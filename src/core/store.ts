// Postgres access: run log, write log, workspace tokens, rate limit, delete-my-data.

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import type { WriteLog } from "./apply.js";
import type { Proposal } from "./types.js";

export class Store {
  readonly pool: pg.Pool;

  constructor(connectionString = process.env.DATABASE_URL) {
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    this.pool = new pg.Pool({ connectionString, max: 5 });
  }

  async migrate(schemaPath = new URL("../../sql/schema.sql", import.meta.url)): Promise<void> {
    await this.pool.query(readFileSync(schemaPath, "utf8"));
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  async logRun(r: {
    workspaceId: string | null;
    source: "app" | "demo" | "eval";
    notePageId: string;
    dataSourceId: string;
    proposal?: Proposal;
    error?: string;
    effort: string;
    evalLabel?: string;
    evalCase?: string;
    evalRun?: number;
    /** false: log the numbers only, not the proposal text (demo previews of pasted notes). */
    keepContent?: boolean;
  }): Promise<string> {
    const p = r.proposal;
    const res = await this.pool.query(
      `insert into runs (workspace_id, source, note_page_id, data_source_id, model, effort, input_tokens, output_tokens,
         cache_read, cache_write, cost_usd, model_ms, total_ms, proposed, flagged, already_tracked, error, proposal,
         eval_label, eval_case, eval_run)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) returning id`,
      [
        r.workspaceId,
        r.source,
        r.notePageId,
        r.dataSourceId,
        "claude-opus-5-5",
        r.effort,
        p?.usage.inputTokens ?? 0,
        p?.usage.outputTokens ?? 0,
        p?.usage.cacheReadTokens ?? 0,
        p?.usage.cacheWriteTokens ?? 0,
        p?.costUsd ?? 0,
        p?.modelMs ?? 0,
        p?.totalMs ?? 0,
        p?.tasks.length ?? 0,
        p?.tasks.filter((t) => !t.preselected).length ?? 0,
        p?.alreadyTracked.length ?? 0,
        r.error ?? null,
        p && r.keepContent !== false ? JSON.stringify(p) : null,
        r.evalLabel ?? null,
        r.evalCase ?? null,
        r.evalRun ?? null,
      ],
    );
    return res.rows[0].id;
  }

  async getRun(id: string, workspaceId: string | null): Promise<{ proposal: Proposal; dataSourceId: string } | null> {
    const res = await this.pool.query(
      `select proposal, data_source_id from runs where id = $1 and workspace_id is not distinct from $2 and proposal is not null`,
      [id, workspaceId],
    );
    return res.rows[0] ? { proposal: res.rows[0].proposal, dataSourceId: res.rows[0].data_source_id } : null;
  }

  writeLog(workspaceId: string, runId: string | null): WriteLog {
    return {
      lookup: async (key) => {
        const res = await this.pool.query(`select notion_page_id from writes where workspace_id = $1 and key = $2`, [workspaceId, key]);
        return res.rows[0]?.notion_page_id ?? null;
      },
      record: async (key, notionPageId, url) => {
        await this.pool.query(
          `insert into writes (workspace_id, key, run_id, notion_page_id, url) values ($1,$2,$3,$4,$5) on conflict do nothing`,
          [workspaceId, key, runId, notionPageId, url],
        );
      },
    };
  }

  // ---- workspaces (public integration) ----

  async saveWorkspace(w: { id: string; name: string; botId: string; token: string; refreshToken: string | null }): Promise<void> {
    await this.pool.query(
      `insert into workspaces (id, name, bot_id, token_enc, refresh_enc) values ($1,$2,$3,$4,$5)
       on conflict (id) do update set name = excluded.name, bot_id = excluded.bot_id, token_enc = excluded.token_enc,
         refresh_enc = excluded.refresh_enc, last_seen_at = now()`,
      [w.id, w.name, w.botId, encrypt(w.token), w.refreshToken ? encrypt(w.refreshToken) : null],
    );
  }

  async workspace(id: string): Promise<{ name: string; token: string; refreshToken: string | null } | null> {
    const res = await this.pool.query(
      `update workspaces set last_seen_at = now() where id = $1 returning name, token_enc, refresh_enc`,
      [id],
    );
    const r = res.rows[0];
    return r ? { name: r.name, token: decrypt(r.token_enc), refreshToken: r.refresh_enc ? decrypt(r.refresh_enc) : null } : null;
  }

  /** Delete-my-data: the token, every run and every write record for the workspace. */
  async deleteWorkspace(id: string): Promise<{ runs: number; writes: number }> {
    const client = await this.pool.connect();
    try {
      await client.query("begin");
      const w = await client.query(`delete from writes where workspace_id = $1`, [id]);
      const r = await client.query(`delete from runs where workspace_id = $1`, [id]);
      await client.query(`delete from workspaces where id = $1`, [id]);
      await client.query(`delete from rate_events where bucket = $1`, [id]);
      await client.query("commit");
      return { runs: r.rowCount ?? 0, writes: w.rowCount ?? 0 };
    } catch (e) {
      await client.query("rollback");
      throw e;
    } finally {
      client.release();
    }
  }

  /** Clears note content from run logs older than `days`; keeps the numbers. */
  async purgeOldContent(days = 30): Promise<number> {
    const res = await this.pool.query(
      `update runs set proposal = null where proposal is not null and source <> 'eval' and created_at < now() - make_interval(days => $1)`,
      [days],
    );
    return res.rowCount ?? 0;
  }

  /** True if the bucket is under `max` events in the last `windowSec`; records the event when allowed. */
  async allow(bucket: string, max: number, windowSec: number): Promise<boolean> {
    const res = await this.pool.query(
      `select count(*)::int as n from rate_events where bucket = $1 and at > now() - make_interval(secs => $2)`,
      [bucket, windowSec],
    );
    if (res.rows[0].n >= max) return false;
    await this.pool.query(`insert into rate_events (bucket) values ($1)`, [bucket]);
    return true;
  }
}

// ---- token encryption: AES-256-GCM with a key derived from MINUTES_SECRET ----

function key(): Buffer {
  const secret = process.env.MINUTES_SECRET;
  if (!secret || secret.length < 32) throw new Error("MINUTES_SECRET must be set (32+ characters)");
  return createHash("sha256").update(secret).digest();
}

export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}

export function decrypt(packed: string): string {
  const [iv, tag, body] = packed.split(".").map((s) => Buffer.from(s, "base64url"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]).toString("utf8");
}
