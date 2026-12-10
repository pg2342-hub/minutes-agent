import { describe, expect, it } from "vitest";
import { applyApproved, MemoryWriteLog } from "../src/core/apply.js";
import type { NotionGateway } from "../src/core/notion.js";
import type { Proposal, TaskDbSchema } from "../src/core/types.js";

const schema: TaskDbSchema = {
  dataSourceId: "ds",
  name: "Tasks",
  titleProp: "Task",
  owner: { prop: "Owner", kind: "select" },
  key: { prop: "Minutes key" },
};

function proposal(): Proposal {
  return {
    note: { pageId: "n1", url: "https://notion.so/n1", title: "Sync", meetingDate: "2026-03-04" },
    dataSourceId: "ds",
    tasks: [
      { id: "p1", title: "Send deck", owner: "Priya Shah", due: "2026-03-06", dueText: "Friday", quote: "send the deck", confidence: "high", reviewerNote: null, flags: [], key: "mn_a", preselected: true },
      { id: "p2", title: "Book room", owner: null, due: null, dueText: null, quote: "book a room", confidence: "high", reviewerNote: null, flags: ["no_owner"], key: "mn_b", preselected: true },
    ],
    alreadyTracked: [],
    notTasks: [],
    model: "claude-opus-5-5",
    effort: "medium",
    usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
    costUsd: 0,
    modelMs: 0,
    totalMs: 0,
  };
}

/** A fake Notion that stores created pages and answers key lookups from them. */
function fakeNotion() {
  const pages: { id: string; title: string; owner: string | null; key: string }[] = [];
  const gw = {
    async findByKey(_s: TaskDbSchema, key: string) {
      return pages.find((p) => p.key === key)?.id ?? null;
    },
    async createTask(_s: TaskDbSchema, t: { title: string; owner: string | null; key: string }) {
      const id = `page-${pages.length + 1}`;
      pages.push({ id, title: t.title, owner: t.owner, key: t.key });
      return { id, url: `https://notion.so/${id}` };
    },
  };
  return { gw: gw as unknown as NotionGateway, pages };
}

describe("applyApproved", () => {
  it("writes approved tasks with the reviewer's edits", async () => {
    const { gw, pages } = fakeNotion();
    const res = await applyApproved(gw, schema, [], proposal(), [{ taskId: "p1", title: "Send the board deck", owner: "Marcus Lee" }], new MemoryWriteLog());
    expect(res).toEqual([expect.objectContaining({ taskId: "p1", status: "created" })]);
    expect(pages).toEqual([expect.objectContaining({ title: "Send the board deck", owner: "Marcus Lee", key: "mn_a" })]);
  });

  it("never writes the same task twice, even with a fresh run log (the key column stops it)", async () => {
    const { gw, pages } = fakeNotion();
    const p = proposal();
    await applyApproved(gw, schema, [], p, [{ taskId: "p1" }, { taskId: "p2" }], new MemoryWriteLog());
    const again = await applyApproved(gw, schema, [], p, [{ taskId: "p1" }, { taskId: "p2" }], new MemoryWriteLog());
    expect(again.map((r) => r.status)).toEqual(["skipped_already_written", "skipped_already_written"]);
    expect(pages).toHaveLength(2);
  });

  it("an edited title keeps the original key, so editing cannot create a second copy", async () => {
    const { gw, pages } = fakeNotion();
    const p = proposal();
    const log = new MemoryWriteLog();
    await applyApproved(gw, schema, [], p, [{ taskId: "p1" }], log);
    await applyApproved(gw, schema, [], p, [{ taskId: "p1", title: "Something else" }], log);
    expect(pages).toHaveLength(1);
  });

  it("reports an unknown task id instead of throwing", async () => {
    const { gw } = fakeNotion();
    const res = await applyApproved(gw, schema, [], proposal(), [{ taskId: "p9" }], new MemoryWriteLog());
    expect(res[0].status).toBe("failed");
  });
});
