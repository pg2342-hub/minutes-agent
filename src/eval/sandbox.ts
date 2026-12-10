// The seeded test workspace. Under one root page shared with the integration:
//   Eval notes        a database of the eval meeting notes (one page per case, re-written when a note changes)
//   Run <label>       a page per eval run, holding one fresh task database per case and run
// Every note and task here is written for the eval about an invented company.

import { createHash } from "node:crypto";
import { isFullPage } from "@notionhq/client";
import type { NotionGateway } from "../core/notion.js";
import type { EvalCase, SeedTask } from "./cases.js";

const NOTES_DB_TITLE = "Eval notes";

export class Sandbox {
  private notesDataSource: string | null = null;
  private noteIds = new Map<string, string>();

  constructor(
    private notion: NotionGateway,
    readonly rootPageId: string,
    readonly team: string[],
  ) {}

  /** Make sure every case's note exists with its current text; returns case id -> page id. */
  async syncNotes(cases: EvalCase[]): Promise<Map<string, string>> {
    const ds = await this.ensureNotesDb();
    const existing = new Map<string, { id: string; hash: string }>();
    let cursor: string | undefined;
    do {
      const res = await this.notion.call((c) => c.dataSources.query({ data_source_id: ds, start_cursor: cursor, page_size: 100 }));
      for (const row of res.results) {
        if (!isFullPage(row) || row.in_trash) continue;
        const caseId = plain(row.properties["Case"]);
        if (caseId) existing.set(caseId, { id: row.id, hash: plain(row.properties["Hash"]) });
      }
      cursor = res.has_more ? (res.next_cursor ?? undefined) : undefined;
    } while (cursor);

    for (const c of cases) {
      const hash = noteHash(c);
      const found = existing.get(c.id);
      if (found && found.hash === hash) {
        this.noteIds.set(c.id, found.id);
        continue;
      }
      if (found) await this.notion.call((cl) => cl.pages.update({ page_id: found.id, in_trash: true }));
      const page = await this.notion.call((cl) =>
        cl.pages.create({
          parent: { data_source_id: ds },
          properties: {
            Name: { title: [{ text: { content: c.input.meeting.title } }] },
            Date: { date: { start: c.input.meeting.date } },
            Case: { rich_text: [{ text: { content: c.id } }] },
            Hash: { rich_text: [{ text: { content: hash } }] },
          },
          markdown: c.input.note,
          markdown_version: "v2",
        }),
      );
      this.noteIds.set(c.id, page.id);
    }
    return this.noteIds;
  }

  async createRunPage(label: string): Promise<string> {
    const page = await this.notion.call((c) =>
      c.pages.create({
        parent: { page_id: this.rootPageId },
        properties: { title: { title: [{ text: { content: `Run ${label}` } }] } },
      }),
    );
    return page.id;
  }

  /** A fresh task database for one case and run, seeded with the case's open tasks. Returns its data source id and seeded ids. */
  async createTaskDb(runPageId: string, caseId: string, run: number, seed: SeedTask[]): Promise<{ dataSourceId: string; databaseId: string; seeded: Record<string, string> }> {
    const db = await this.notion.call((c) =>
      c.databases.create({
        parent: { type: "page_id", page_id: runPageId },
        title: [{ text: { content: `${caseId} run ${run} tasks` } }],
        initial_data_source: {
          properties: {
            Task: { title: {} },
            Owner: { select: { options: this.team.map((name) => ({ name })) } },
            Due: { date: {} },
            Status: { select: { options: [{ name: "Not started" }, { name: "In progress" }, { name: "Done" }] } },
            "Meeting notes": { url: {} },
            "Minutes key": { rich_text: {} },
          },
        },
      }),
    );
    const dataSourceId = "data_sources" in db && db.data_sources.length ? db.data_sources[0].id : db.id;
    const seeded: Record<string, string> = {};
    for (const t of seed) {
      const props: Record<string, unknown> = {
        Task: { title: [{ text: { content: t.title } }] },
        Status: { select: { name: t.status ?? "Not started" } },
      };
      if (t.owner) props.Owner = { select: { name: t.owner } };
      if (t.due) props.Due = { date: { start: t.due } };
      const page = await this.notion.call((c) => c.pages.create({ parent: { data_source_id: dataSourceId }, properties: props as never }));
      seeded[t.ref] = page.id;
    }
    return { dataSourceId, databaseId: db.id, seeded };
  }

  async trash(pageId: string): Promise<void> {
    await this.notion.call((c) => c.pages.update({ page_id: pageId, in_trash: true }));
  }

  private async ensureNotesDb(): Promise<string> {
    if (this.notesDataSource) return this.notesDataSource;
    const kids = await this.notion.call((c) => c.blocks.children.list({ block_id: this.rootPageId, page_size: 100 }));
    for (const b of kids.results) {
      if ("type" in b && b.type === "child_database" && b.child_database.title === NOTES_DB_TITLE) {
        this.notesDataSource = await this.notion.resolveDataSource(b.id);
        return this.notesDataSource;
      }
    }
    const db = await this.notion.call((c) =>
      c.databases.create({
        parent: { type: "page_id", page_id: this.rootPageId },
        title: [{ text: { content: NOTES_DB_TITLE } }],
        initial_data_source: {
          properties: { Name: { title: {} }, Date: { date: {} }, Case: { rich_text: {} }, Hash: { rich_text: {} } },
        },
      }),
    );
    this.notesDataSource = "data_sources" in db && db.data_sources.length ? db.data_sources[0].id : db.id;
    return this.notesDataSource;
  }
}

function noteHash(c: EvalCase): string {
  return createHash("sha256").update(`${c.input.meeting.title}|${c.input.meeting.date}|${c.input.note}`).digest("hex").slice(0, 16);
}

function plain(v: unknown): string {
  const p = v as { type?: string; rich_text?: { plain_text: string }[]; title?: { plain_text: string }[] } | undefined;
  if (!p) return "";
  const parts = p.type === "title" ? p.title : p.rich_text;
  return (parts ?? []).map((t) => t.plain_text).join("");
}
