// Notion adapter: reads a meeting note, reads a task database's schema, rows and
// assignees, and creates task pages. Every call goes through one rate limiter
// (Notion allows about 3 requests a second per integration).

import { Client, isFullDataSource, isFullPage, isFullUser, iterateAllDataSourceRows } from "@notionhq/client";
import type { PageObjectResponse } from "@notionhq/client";
import type { Assignee, ExistingTask, MeetingNote, TaskDbSchema } from "./types.js";
import { RateLimiter } from "./ratelimit.js";

type Props = PageObjectResponse["properties"];
type PropValue = Props[string];

const OWNER_NAMES = /^(owner|assignee|assigned to|assign|dri|responsible|person|who)$/i;
const DUE_NAMES = /^(due|due date|deadline|date|due by|by when)$/i;
const SOURCE_NAMES = /^(source|meeting|meeting notes|from|note|notes|link|source note)$/i;
const KEY_NAMES = /^(minutes key)$/i;
const STATUS_INITIAL = /^(not started|to ?do|todo|open|backlog|new)$/i;

export class NotionGateway {
  readonly client: Client;
  private limiter: RateLimiter;

  constructor(token: string, opts: { requestsPerSecond?: number } = {}) {
    this.client = new Client({ auth: token, retry: { maxRetries: 4 } });
    this.limiter = new RateLimiter(opts.requestsPerSecond ?? 2.5);
  }

  /** Run one Notion call under the shared rate limit. */
  call<T>(fn: (c: Client) => Promise<T>): Promise<T> {
    return this.limiter.run(() => fn(this.client));
  }

  async readNote(pageId: string): Promise<MeetingNote> {
    const page = await this.call((c) => c.pages.retrieve({ page_id: pageId }));
    if (!isFullPage(page)) throw new Error(`no access to page ${pageId}`);
    const md = await this.call((c) =>
      c.pages.retrieveMarkdown({ page_id: pageId, markdown_version: "v2", include_transcript: false }),
    );
    let markdown = md.markdown;
    // Long notes come back truncated; fetch the missing subtrees so nothing is cut silently.
    for (const blockId of md.truncated ? md.unknown_block_ids : []) {
      const part = await this.call((c) =>
        c.pages.retrieveMarkdown({ page_id: blockId, markdown_version: "v2", include_transcript: false }),
      );
      markdown += "\n" + part.markdown;
    }
    return {
      pageId: page.id,
      url: page.url,
      title: titleOf(page.properties) || "Untitled meeting",
      meetingDate: meetingDateOf(page),
      markdown,
    };
  }

  /** Find the task data source inside a database (or accept a data source id directly). */
  async resolveDataSource(id: string): Promise<string> {
    try {
      const db = await this.call((c) => c.databases.retrieve({ database_id: id }));
      const sources = "data_sources" in db ? db.data_sources : [];
      if (sources.length > 0) return sources[0].id;
    } catch {
      // not a database id; fall through and treat it as a data source id
    }
    return id;
  }

  async readSchema(dataSourceId: string): Promise<TaskDbSchema> {
    const ds = await this.call((c) => c.dataSources.retrieve({ data_source_id: dataSourceId }));
    if (!isFullDataSource(ds)) throw new Error(`no access to data source ${dataSourceId}`);
    const entries = Object.entries(ds.properties);

    const title = entries.find(([, p]) => p.type === "title");
    if (!title) throw new Error("task database has no title property");
    const schema: TaskDbSchema = {
      dataSourceId,
      name: ds.title.map((t) => t.plain_text).join("") || "Tasks",
      titleProp: title[0],
    };

    // A named owner column first (people, select or text); otherwise the first people column.
    const owner =
      entries.find(([name, p]) => OWNER_NAMES.test(name.trim()) && ["people", "select", "rich_text"].includes(p.type)) ??
      entries.find(([, p]) => p.type === "people");
    if (owner) schema.owner = { prop: owner[0], kind: owner[1].type as "people" | "select" | "rich_text" };

    const due = entries.find(([name, p]) => p.type === "date" && DUE_NAMES.test(name.trim()));
    if (due) schema.due = { prop: due[0] };

    const status = entries.find(([, p]) => p.type === "status") ?? entries.find(([n, p]) => p.type === "select" && /status/i.test(n));
    if (status) {
      const [prop, cfg] = status;
      let options: string[] = [];
      let initial = "";
      if (cfg.type === "status") {
        options = cfg.status.options.map((o) => o.name);
        const todo = cfg.status.groups.find((g) => /to-?do/i.test(g.name));
        const firstTodo = todo && cfg.status.options.find((o) => todo.option_ids.includes(o.id));
        initial = firstTodo?.name ?? options.find((o) => STATUS_INITIAL.test(o)) ?? options[0] ?? "";
        schema.status = { prop, kind: "status", options, initial };
      } else if (cfg.type === "select") {
        options = cfg.select.options.map((o) => o.name);
        initial = options.find((o) => STATUS_INITIAL.test(o)) ?? options[0] ?? "";
        schema.status = { prop, kind: "select", options, initial };
      }
    }

    const source = entries.find(([name, p]) => (p.type === "url" || p.type === "rich_text") && SOURCE_NAMES.test(name.trim()));
    if (source) schema.source = { prop: source[0], kind: source[1].type as "url" | "rich_text" };

    const key = entries.find(([name, p]) => p.type === "rich_text" && KEY_NAMES.test(name.trim()));
    if (key) schema.key = { prop: key[0] };
    return schema;
  }

  /** People a task can go to: workspace members for a people property, the options for a select. */
  async readAssignees(schema: TaskDbSchema): Promise<Assignee[]> {
    if (!schema.owner) return [];
    if (schema.owner.kind === "people") {
      const out: Assignee[] = [];
      let cursor: string | undefined;
      do {
        const page = await this.call((c) => c.users.list({ start_cursor: cursor, page_size: 100 }));
        for (const u of page.results) {
          if (isFullUser(u) && u.type === "person" && u.name) out.push({ name: u.name, userId: u.id });
        }
        cursor = page.has_more ? (page.next_cursor ?? undefined) : undefined;
      } while (cursor);
      return out;
    }
    if (schema.owner.kind === "select") {
      const ds = await this.call((c) => c.dataSources.retrieve({ data_source_id: schema.dataSourceId }));
      if (!isFullDataSource(ds)) return [];
      const cfg = ds.properties[schema.owner.prop];
      return cfg?.type === "select" ? cfg.select.options.map((o) => ({ name: o.name })) : [];
    }
    return []; // free-text owner: any name is allowed, nothing to match against
  }

  /** Open tasks only: done tasks cannot be duplicated by a new action item. Capped to keep the prompt small. */
  async readOpenTasks(schema: TaskDbSchema, limit = 200): Promise<ExistingTask[]> {
    const out: ExistingTask[] = [];
    const rows = iterateAllDataSourceRows(this.client, { data_source_id: schema.dataSourceId });
    // The helper paginates itself, so each page is not rate limited individually; pages are 100 rows.
    for await (const row of rows) {
      if (!isFullPage(row) || row.in_trash) continue;
      const t = rowToTask(row, schema);
      if (t.status && /^(done|complete|completed|closed|archived|cancel+ed)$/i.test(t.status)) continue;
      out.push(t);
      if (out.length >= limit) break;
    }
    return out;
  }

  async readAllTasks(schema: TaskDbSchema): Promise<(ExistingTask & { source: string | null; body?: string })[]> {
    const out: (ExistingTask & { source: string | null })[] = [];
    for await (const row of iterateAllDataSourceRows(this.client, { data_source_id: schema.dataSourceId })) {
      if (!isFullPage(row) || row.in_trash) continue;
      out.push({ ...rowToTask(row, schema), source: schema.source ? textOf(row.properties[schema.source.prop]) : null });
    }
    return out;
  }

  async findByKey(schema: TaskDbSchema, key: string): Promise<string | null> {
    if (!schema.key) return null;
    const res = await this.call((c) =>
      c.dataSources.query({
        data_source_id: schema.dataSourceId,
        filter: { property: schema.key!.prop, rich_text: { equals: key } },
        page_size: 1,
      }),
    );
    return res.results[0]?.id ?? null;
  }

  async createTask(
    schema: TaskDbSchema,
    task: { title: string; owner: string | null; due: string | null; key: string; quote: string },
    note: { url: string; title: string },
    assignees: Assignee[],
  ): Promise<{ id: string; url: string }> {
    const properties: Record<string, unknown> = {
      [schema.titleProp]: { title: [{ text: { content: task.title.slice(0, 2000) } }] },
    };
    if (schema.owner && task.owner) {
      if (schema.owner.kind === "people") {
        const user = assignees.find((a) => a.name === task.owner && a.userId);
        if (user) properties[schema.owner.prop] = { people: [{ id: user.userId }] };
      } else if (schema.owner.kind === "select") {
        properties[schema.owner.prop] = { select: { name: task.owner } };
      } else {
        properties[schema.owner.prop] = { rich_text: [{ text: { content: task.owner } }] };
      }
    }
    if (schema.due && task.due) properties[schema.due.prop] = { date: { start: task.due } };
    if (schema.status?.initial) {
      properties[schema.status.prop] =
        schema.status.kind === "status" ? { status: { name: schema.status.initial } } : { select: { name: schema.status.initial } };
    }
    if (schema.source) {
      properties[schema.source.prop] =
        schema.source.kind === "url" ? { url: note.url } : { rich_text: [{ text: { content: note.title, link: { url: note.url } } }] };
    }
    if (schema.key) properties[schema.key.prop] = { rich_text: [{ text: { content: task.key } }] };

    const markdown = [`From [${escapeMd(note.title)}](${note.url}):`, "", `> ${task.quote.replace(/\n+/g, " ")}`].join("\n");
    const page = await this.call((c) =>
      c.pages.create({
        parent: { data_source_id: schema.dataSourceId },
        // The SDK's property union is wide; the shapes above follow it.
        properties: properties as never,
        markdown,
        markdown_version: "v2",
      }),
    );
    return { id: page.id, url: "url" in page ? page.url : "" };
  }
}

export function rowToTask(row: PageObjectResponse, schema: TaskDbSchema): ExistingTask {
  const p = row.properties;
  return {
    id: row.id,
    title: textOf(p[schema.titleProp]) ?? "",
    owner: schema.owner ? ownerOf(p[schema.owner.prop]) : null,
    due: schema.due ? dateOf(p[schema.due.prop]) : null,
    status: schema.status ? textOf(p[schema.status.prop]) : null,
    key: schema.key ? textOf(p[schema.key.prop]) : null,
  };
}

export function textOf(v: PropValue | undefined): string | null {
  if (!v) return null;
  switch (v.type) {
    case "title":
      return v.title.map((t) => t.plain_text).join("");
    case "rich_text":
      return v.rich_text.map((t) => t.plain_text).join("") || null;
    case "select":
      return v.select?.name ?? null;
    case "status":
      return v.status?.name ?? null;
    case "url":
      return v.url;
    default:
      return null;
  }
}

function ownerOf(v: PropValue | undefined): string | null {
  if (!v) return null;
  if (v.type === "people") {
    const names = v.people.map((u) => ("name" in u && u.name) || "").filter(Boolean);
    return names.join(", ") || null;
  }
  return textOf(v);
}

function dateOf(v: PropValue | undefined): string | null {
  return v?.type === "date" ? (v.date?.start?.slice(0, 10) ?? null) : null;
}

function titleOf(props: Props): string {
  for (const v of Object.values(props)) if (v.type === "title") return v.title.map((t) => t.plain_text).join("");
  return "";
}

/** A "Date" / "Meeting date" property if the note has one, else the day the page was created. */
function meetingDateOf(page: PageObjectResponse): string {
  for (const [name, v] of Object.entries(page.properties)) {
    if (v.type === "date" && /date|when|meeting/i.test(name) && v.date?.start) return v.date.start.slice(0, 10);
  }
  return page.created_time.slice(0, 10);
}

function escapeMd(s: string): string {
  return s.replace(/([\[\]])/g, "\\$1");
}
