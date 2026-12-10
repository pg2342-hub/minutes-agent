// Runs against a real Postgres when DATABASE_URL is set (CI starts one); skipped otherwise.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { decrypt, encrypt, Store } from "../src/core/store.js";

const url = process.env.DATABASE_URL;
process.env.MINUTES_SECRET ??= "test-secret-test-secret-test-secret-123";

describe.skipIf(!url)("Store", () => {
  let store: Store;
  const ws = `test-ws-${Date.now()}`;

  beforeAll(async () => {
    store = new Store(url);
    await store.migrate();
  });
  afterAll(async () => {
    await store.deleteWorkspace(ws);
    await store.close();
  });

  it("encrypts tokens at rest and reads them back", async () => {
    await store.saveWorkspace({ id: ws, name: "Test", botId: "b", token: "secret_abc", refreshToken: null });
    const raw = await store.pool.query("select token_enc from workspaces where id = $1", [ws]);
    expect(raw.rows[0].token_enc).not.toContain("secret_abc");
    expect((await store.workspace(ws))?.token).toBe("secret_abc");
  });

  it("the write log remembers keys per workspace", async () => {
    const log = store.writeLog(ws, null);
    expect(await log.lookup("mn_x")).toBeNull();
    await log.record("mn_x", "page-1", "https://notion.so/page-1");
    expect(await log.lookup("mn_x")).toBe("page-1");
    expect(await store.writeLog("other-ws", null).lookup("mn_x")).toBeNull();
  });

  it("rate limits per bucket", async () => {
    const bucket = `${ws}-rl`;
    expect(await store.allow(bucket, 2, 60)).toBe(true);
    expect(await store.allow(bucket, 2, 60)).toBe(true);
    expect(await store.allow(bucket, 2, 60)).toBe(false);
    await store.pool.query("delete from rate_events where bucket = $1", [bucket]);
  });

  it("delete-my-data removes the token, runs and writes", async () => {
    await store.logRun({ workspaceId: ws, source: "app", notePageId: "n", dataSourceId: "d", effort: "medium" });
    const removed = await store.deleteWorkspace(ws);
    expect(removed.runs).toBe(1);
    expect(removed.writes).toBe(1);
    expect(await store.workspace(ws)).toBeNull();
  });
});

describe("token encryption", () => {
  it("round-trips and uses a fresh IV each time", () => {
    const a = encrypt("hello");
    expect(decrypt(a)).toBe("hello");
    expect(encrypt("hello")).not.toBe(a);
  });
});
