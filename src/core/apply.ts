// Writes the tasks a reviewer approved. Each task carries a write key; a key that was
// already written (in the run log, or in the database's "Minutes key" column) is skipped,
// so approving twice or re-running a note never creates a duplicate task.

import type { NotionGateway } from "./notion.js";
import type { Approval, Assignee, Proposal, TaskDbSchema, WriteResult } from "./types.js";

export interface WriteLog {
  /** Returns the Notion page id if this key was written before in this workspace. */
  lookup(key: string): Promise<string | null>;
  record(key: string, notionPageId: string, url: string): Promise<void>;
}

export async function applyApproved(
  notion: NotionGateway,
  schema: TaskDbSchema,
  assignees: Assignee[],
  proposal: Proposal,
  approvals: Approval[],
  log: WriteLog,
): Promise<WriteResult[]> {
  const results: WriteResult[] = [];
  for (const a of approvals) {
    const task = proposal.tasks.find((t) => t.id === a.taskId);
    if (!task) {
      results.push({ taskId: a.taskId, key: "", status: "failed", error: "not in this proposal" });
      continue;
    }
    const title = (a.title ?? task.title).trim();
    const owner = a.owner === undefined ? task.owner : a.owner;
    const due = a.due === undefined ? task.due : a.due;
    // The key follows the proposed task, not the edit, so editing a title cannot sneak a second copy in.
    const key = task.key;
    try {
      const prior = (await log.lookup(key)) ?? (await notion.findByKey(schema, key));
      if (prior) {
        results.push({ taskId: task.id, key, status: "skipped_already_written", notionPageId: prior });
        continue;
      }
      const page = await notion.createTask(schema, { title, owner, due, key, quote: task.quote }, proposal.note, assignees);
      await log.record(key, page.id, page.url);
      results.push({ taskId: task.id, key, status: "created", notionPageId: page.id, url: page.url });
    } catch (err) {
      results.push({ taskId: task.id, key, status: "failed", error: err instanceof Error ? err.message : String(err) });
    }
  }
  return results;
}

/** In-memory write log, for the eval and tests. */
export class MemoryWriteLog implements WriteLog {
  private m = new Map<string, string>();
  async lookup(key: string) {
    return this.m.get(key) ?? null;
  }
  async record(key: string, id: string) {
    this.m.set(key, id);
  }
}
