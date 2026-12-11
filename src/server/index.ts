// Minutes web app: connect a Notion workspace (OAuth), pick a meeting note and a task
// database, review the proposed tasks, write the approved ones. Also serves the guided
// demo (recorded examples plus a live preview on pasted notes, no sign-in, no writes).

import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Client, isFullDataSource, isFullPage } from "@notionhq/client";
import { Hono, type Context } from "hono";
import { deleteCookie, getSignedCookie, setSignedCookie } from "hono/cookie";
import { secureHeaders } from "hono/secure-headers";
import { MinutesAgent } from "../core/agent.js";
import { applyApproved } from "../core/apply.js";
import { guard } from "../core/guard.js";
import { NotionGateway } from "../core/notion.js";
import { propose, readContext } from "../core/propose.js";
import { Store } from "../core/store.js";
import type { Approval, MeetingNote } from "../core/types.js";
import { costOf } from "../core/agent.js";
import Anthropic from "@anthropic-ai/sdk";

let _anthropic: Anthropic | null = null;
const agentClient = () => (_anthropic ??= new Anthropic());

const PORT = Number(process.env.PORT ?? 8799);
const BASE_URL = (process.env.BASE_URL ?? `http://localhost:${PORT}`).replace(/\/$/, "");
const CLIENT_ID = process.env.NOTION_OAUTH_CLIENT_ID ?? "";
const CLIENT_SECRET = process.env.NOTION_OAUTH_CLIENT_SECRET ?? "";
const SECRET = process.env.MINUTES_SECRET ?? "";
if (SECRET.length < 32) throw new Error("MINUTES_SECRET must be set (32+ characters)");

// Limits for the public app. Each proposal is one Claude Opus 5.5 call (about $0.05).
const LIMITS = {
  proposePerWorkspaceHour: 20,
  previewPerClientHour: 5,
  previewGlobalDay: 150,
  noteMaxChars: 60000, // a one-hour transcript is about 50,000 characters
};

const store = new Store();
await store.migrate();
const agent = new MinutesAgent();
const app = new Hono();
const secure = BASE_URL.startsWith("https://");

app.use(
  "*",
  secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      fontSrc: ["'self'"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
      frameAncestors: ["'none'"],
    },
  }),
);

// ---------- session: a signed cookie holding the workspace id ----------

async function workspaceId(c: Context): Promise<string | null> {
  const v = await getSignedCookie(c, SECRET, "mn_ws");
  return v || null;
}

async function gatewayFor(c: Context): Promise<{ ws: string; notion: NotionGateway } | null> {
  const ws = await workspaceId(c);
  if (!ws) return null;
  const w = await store.workspace(ws);
  if (!w) return null;
  return { ws, notion: new NotionGateway(w.token) };
}

// ---------- OAuth ----------

app.get("/oauth/start", async (c) => {
  if (!CLIENT_ID) return c.text("Notion OAuth is not configured on this server.", 503);
  const state = randomBytes(16).toString("hex");
  await setSignedCookie(c, "mn_state", state, SECRET, { httpOnly: true, secure, sameSite: "Lax", maxAge: 600, path: "/" });
  const url = new URL("https://api.notion.com/v1/oauth/authorize");
  url.search = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: "code",
    owner: "user",
    redirect_uri: `${BASE_URL}/oauth/callback`,
    state,
  }).toString();
  return c.redirect(url.toString());
});

app.get("/oauth/callback", async (c) => {
  const state = await getSignedCookie(c, SECRET, "mn_state");
  deleteCookie(c, "mn_state", { path: "/" });
  if (!state || state !== c.req.query("state")) return c.text("Sign-in expired or was tampered with. Start again.", 400);
  const code = c.req.query("code");
  if (!code) return c.redirect("/?connect=cancelled");
  const tok = await new Client().oauth.token({
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    grant_type: "authorization_code",
    code,
    redirect_uri: `${BASE_URL}/oauth/callback`,
  });
  // The owner's email comes back in this response; it is not stored.
  await store.saveWorkspace({
    id: tok.workspace_id,
    name: tok.workspace_name ?? "",
    botId: tok.bot_id,
    token: tok.access_token,
    refreshToken: tok.refresh_token,
  });
  // When the user picked the starter template on Notion's screen, Notion copied it into their
  // workspace; remember that page so the app can preselect its note and task database.
  const tpl = (tok as { duplicated_template_id?: string | null }).duplicated_template_id;
  if (tpl) {
    await setSignedCookie(c, "mn_tpl", tpl, SECRET, { httpOnly: true, secure, sameSite: "Lax", maxAge: 60 * 60 * 24 * 30, path: "/" });
  } else {
    deleteCookie(c, "mn_tpl", { path: "/" });
  }
  await setSignedCookie(c, "mn_ws", tok.workspace_id, SECRET, {
    httpOnly: true,
    secure,
    sameSite: "Lax",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
  return c.redirect("/app");
});

// ---------- the connected app ----------

app.get("/api/me", async (c) => {
  const ws = await workspaceId(c);
  const w = ws ? await store.workspace(ws) : null;
  return c.json({ connected: Boolean(w), workspace: w?.name ?? null, oauth: Boolean(CLIENT_ID) });
});

/** Pages the user shared with Minutes (candidates for meeting notes), most recently edited first. */
app.get("/api/notes", async (c) => {
  const g = await gatewayFor(c);
  if (!g) return c.json({ error: "not connected" }, 401);
  const res = await g.notion.call((cl) =>
    cl.search({
      query: c.req.query("q") ?? "",
      filter: { property: "object", value: "page" },
      sort: { direction: "descending", timestamp: "last_edited_time" },
      page_size: 25,
    }),
  );
  // Rows of a database are tasks, not meeting notes.
  const pages = res.results
    .filter(isFullPage)
    .filter((p) => p.parent.type !== "data_source_id" && p.parent.type !== "database_id")
    .map((p) => ({
      id: p.id,
      title: Object.values(p.properties).find((v) => v.type === "title")?.title.map((t) => t.plain_text).join("") || "Untitled",
      edited: p.last_edited_time,
    }));
  if (!c.req.query("q")) {
    const tpl = await getSignedCookie(c, SECRET, "mn_tpl");
    if (tpl) {
      const inside = await childrenOf(g.notion, tpl).catch(() => null);
      for (const n of [...(inside?.pages ?? [])].reverse()) {
        if (!pages.some((p) => sameId(p.id, n.id))) pages.unshift({ ...n, edited: new Date().toISOString() });
      }
    }
  }
  return c.json({ pages });
});

/** Child pages and databases directly inside a page (Notion search can lag right after sharing). */
async function childrenOf(notion: NotionGateway, pageId: string) {
  const res = await notion.call((cl) => cl.blocks.children.list({ block_id: pageId, page_size: 100 }));
  const pages: { id: string; title: string }[] = [];
  const databases: { id: string; title: string }[] = [];
  for (const b of res.results) {
    if (!("type" in b)) continue;
    if (b.type === "child_page") pages.push({ id: b.id, title: b.child_page.title || "Untitled" });
    if (b.type === "child_database") {
      const db = await notion.call((cl) => cl.databases.retrieve({ database_id: b.id })).catch(() => null);
      const ds = db && "data_sources" in db ? db.data_sources[0] : undefined;
      if (ds) databases.push({ id: ds.id, title: ds.name || b.child_database.title || "Untitled" });
    }
  }
  return { pages, databases };
}

function sameId(a: string, b: string): boolean {
  return a.replace(/-/g, "") === b.replace(/-/g, "");
}

/** The starter template copied during sign-in, if any: its note and task database, for preselection. */
app.get("/api/starter", async (c) => {
  const g = await gatewayFor(c);
  if (!g) return c.json({ error: "not connected" }, 401);
  const tpl = await getSignedCookie(c, SECRET, "mn_tpl");
  if (!tpl) return c.json({ starter: null });
  const inside = await childrenOf(g.notion, tpl).catch(() => null);
  const note = inside?.pages[0];
  const db = inside?.databases[0];
  if (!note || !db) return c.json({ starter: null });
  return c.json({ starter: { noteId: note.id, noteTitle: note.title, dataSourceId: db.id, databaseTitle: db.title } });
});

/** Databases the user shared with Minutes (candidates for the task database). */
app.get("/api/databases", async (c) => {
  const g = await gatewayFor(c);
  if (!g) return c.json({ error: "not connected" }, 401);
  const res = await g.notion.call((cl) =>
    cl.search({ filter: { property: "object", value: "data_source" }, page_size: 50 }),
  );
  const sources = res.results.filter(isFullDataSource).map((d) => ({
    id: d.id,
    title: d.title.map((t) => t.plain_text).join("") || "Untitled",
  }));
  // Notion search can take a while to list a database right after it is shared, so also look
  // inside the starter page and the most recent shared pages that are not database rows.
  const tpl = await getSignedCookie(c, SECRET, "mn_tpl");
  const recent = await g.notion
    .call((cl) => cl.search({ filter: { property: "object", value: "page" }, sort: { direction: "descending", timestamp: "last_edited_time" }, page_size: 10 }))
    .then((r) => r.results.filter(isFullPage).filter((p) => p.parent.type !== "data_source_id" && p.parent.type !== "database_id").map((p) => p.id))
    .catch(() => [] as string[]);
  const roots = [...(tpl ? [tpl] : []), ...recent.filter((id) => !tpl || !sameId(id, tpl))].slice(0, 4);
  for (const root of roots) {
    const inside = await childrenOf(g.notion, root).catch(() => null);
    for (const d of inside?.databases ?? []) if (!sources.some((s) => sameId(s.id, d.id))) sources.push(d);
  }
  return c.json({ databases: sources });
});

app.post("/api/propose", async (c) => {
  const g = await gatewayFor(c);
  if (!g) return c.json({ error: "not connected" }, 401);
  if (!(await store.allow(g.ws, LIMITS.proposePerWorkspaceHour, 3600)))
    return c.json({ error: `Limit reached: ${LIMITS.proposePerWorkspaceHour} notes an hour per workspace.` }, 429);
  const body = await c.req.json<{ notePageId: string; dataSourceId: string }>();
  const started = performance.now();
  try {
    const ctx = await readContext(g.notion, body.notePageId, body.dataSourceId);
    if (ctx.note.markdown.length > LIMITS.noteMaxChars)
      return c.json({ error: `This note is over ${LIMITS.noteMaxChars.toLocaleString()} characters.` }, 413);
    const proposal = await propose(agent, ctx, started);
    const runId = await store.logRun({
      workspaceId: g.ws,
      source: "app",
      notePageId: ctx.note.pageId,
      dataSourceId: ctx.schema.dataSourceId,
      proposal,
      effort: agent.effort,
    });
    return c.json({ runId, proposal, owners: ctx.assignees.map((a) => a.name) });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await store.logRun({ workspaceId: g.ws, source: "app", notePageId: body.notePageId, dataSourceId: body.dataSourceId, error: message, effort: agent.effort });
    return c.json({ error: message }, 502);
  }
});

app.post("/api/apply", async (c) => {
  const g = await gatewayFor(c);
  if (!g) return c.json({ error: "not connected" }, 401);
  const body = await c.req.json<{ runId: string; approvals: Approval[] }>();
  const run = await store.getRun(body.runId, g.ws);
  if (!run) return c.json({ error: "That proposal is not available any more. Run the note again." }, 404);
  const schema = await g.notion.readSchema(run.dataSourceId);
  const assignees = await g.notion.readAssignees(schema);
  const results = await applyApproved(g.notion, schema, assignees, run.proposal, body.approvals, store.writeLog(g.ws, body.runId));
  return c.json({ results });
});

/** Removes the token, every run log and write record for this workspace, and revokes access in Notion. */
app.post("/api/delete-my-data", async (c) => {
  const ws = await workspaceId(c);
  if (!ws) return c.json({ error: "not connected" }, 401);
  const w = await store.workspace(ws);
  if (w && CLIENT_ID) {
    await new Client().oauth.revoke({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, token: w.token }).catch(() => undefined);
  }
  const removed = await store.deleteWorkspace(ws);
  deleteCookie(c, "mn_ws", { path: "/" });
  return c.json({ deleted: true, ...removed });
});

app.post("/api/disconnect", async (c) => {
  deleteCookie(c, "mn_ws", { path: "/" });
  return c.json({ ok: true });
});

// ---------- guided demo: no sign-in, never writes ----------

/** Live preview on pasted notes: the same model call and code checks, against a sample team, with no Notion and no writes. */
app.post("/api/demo/preview", async (c) => {
  const ip = c.req.header("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const client = "demo:" + createHash("sha256").update(ip + SECRET).digest("hex").slice(0, 16);
  if (!(await store.allow(client, LIMITS.previewPerClientHour, 3600)))
    return c.json({ error: `Limit reached: ${LIMITS.previewPerClientHour} previews an hour. Connect Notion to keep going.` }, 429);
  if (!(await store.allow("demo:global", LIMITS.previewGlobalDay, 86400)))
    return c.json({ error: "The live preview has hit its daily limit. The recorded examples still work." }, 429);

  const body = await c.req.json<{ note: string; meetingDate: string; team: string[] }>();
  const text = (body.note ?? "").slice(0, LIMITS.noteMaxChars);
  if (text.trim().length < 20) return c.json({ error: "Paste a longer note." }, 400);
  const meetingDate = /^\d{4}-\d{2}-\d{2}$/.test(body.meetingDate) ? body.meetingDate : new Date().toISOString().slice(0, 10);
  const team = (body.team ?? []).map((n) => String(n).trim()).filter(Boolean).slice(0, 40);
  const assignees = team.map((name) => ({ name }));
  const note: MeetingNote = { pageId: "demo", url: "", title: "Pasted note", meetingDate, markdown: text };

  const started = performance.now();
  try {
    const result = await agent.run({ note, assignees, ownerFreeText: team.length === 0, openTasks: [] });
    const checked = guard(result.raw, {
      notePageId: "demo",
      markdown: text,
      meetingDate,
      assignees,
      ownerFreeText: team.length === 0,
      hasOwnerColumn: true,
      openTasks: [],
    });
    const proposal = {
      note: { pageId: "demo", url: "", title: "Pasted note", meetingDate },
      dataSourceId: "demo",
      ...checked,
      model: "claude-opus-5-5",
      effort: agent.effort,
      usage: result.usage,
      costUsd: costOf(result.usage),
      modelMs: Math.round(result.ms),
      totalMs: Math.round(performance.now() - started),
    };
    // Pasted text is not kept: the run log stores only the numbers for demo runs.
    await store.logRun({ workspaceId: null, source: "demo", notePageId: "demo", dataSourceId: "demo", effort: agent.effort, proposal, keepContent: false });
    return c.json({ proposal });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : String(err) }, 502);
  }
});

app.get("/healthz", (c) => c.json({ ok: true }));

// ---------- setup status: what is configured, as yes/no only, never a value ----------

let setupCache: { at: number; body: unknown } | null = null;
app.get("/api/setup-status", async (c) => {
  if (setupCache && Date.now() - setupCache.at < 30_000) return c.json(setupCache.body);
  const check = async (fn: () => Promise<boolean>) => {
    try {
      return await fn();
    } catch {
      return false;
    }
  };
  const [database, anthropic, notionOauth] = await Promise.all([
    check(async () => (await store.pool.query("select 1 as ok")).rows[0].ok === 1),
    // Status-only: reads the model's metadata, costs nothing.
    check(async () => Boolean(process.env.ANTHROPIC_API_KEY) && (await agentClient().models.retrieve("claude-opus-5-5")).id.length > 0),
    // A deliberately bad code: Notion answers invalid_grant when the client id and secret are right,
    // and invalid_client when they are not. No sign-in happens.
    check(async () => {
      if (!CLIENT_ID || !CLIENT_SECRET) return false;
      const res = await fetch("https://api.notion.com/v1/oauth/token", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Basic ${Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64")}` },
        body: JSON.stringify({ grant_type: "authorization_code", code: "minutes-setup-check", redirect_uri: `${BASE_URL}/oauth/callback` }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return body.error !== "invalid_client" && body.error !== "unauthorized";
    }),
  ]);
  const body = {
    baseUrl: BASE_URL,
    redirectUri: `${BASE_URL}/oauth/callback`,
    checks: {
      database,
      secret: SECRET.length >= 32,
      anthropic,
      oauthId: Boolean(CLIENT_ID),
      oauthSecret: Boolean(CLIENT_SECRET),
      notionOauth,
      https: BASE_URL.startsWith("https://"),
      demo: existsSync("./dist/web/demo.json"),
    },
  };
  setupCache = { at: Date.now(), body };
  return c.json(body);
});

// ---------- static front end ----------

const webRoot = "./dist/web";
if (existsSync(webRoot)) {
  app.use("/assets/*", serveStatic({ root: webRoot }));
  app.use("/demo.json", serveStatic({ root: webRoot }));
  app.use("/favicon.svg", serveStatic({ root: webRoot }));
  // Read per request so a rebuild never serves an index.html that points at deleted assets.
  app.get("*", (c) => c.html(readFileSync(`${webRoot}/index.html`, "utf8")));
}

// Clear note content from run logs older than 30 days, once a day.
setInterval(() => void store.purgeOldContent(30).catch(() => undefined), 24 * 3600 * 1000).unref();

serve({ fetch: app.fetch, port: PORT }, () => console.log(`Minutes on ${BASE_URL}`));
