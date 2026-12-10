// One run of the journey up to review: read the note and the task database, call the
// model, run the code checks. Nothing is written to Notion here.

import { costOf, MinutesAgent } from "./agent.js";
import { guard } from "./guard.js";
import type { NotionGateway } from "./notion.js";
import type { Assignee, ExistingTask, MeetingNote, Proposal, TaskDbSchema } from "./types.js";

export interface ProposeContext {
  note: MeetingNote;
  schema: TaskDbSchema;
  assignees: Assignee[];
  openTasks: ExistingTask[];
}

export async function readContext(notion: NotionGateway, notePageId: string, dataSourceId: string): Promise<ProposeContext> {
  const [note, schema] = await Promise.all([notion.readNote(notePageId), notion.readSchema(dataSourceId)]);
  const [assignees, openTasks] = await Promise.all([notion.readAssignees(schema), notion.readOpenTasks(schema)]);
  return { note, schema, assignees, openTasks };
}

export async function propose(agent: MinutesAgent, ctx: ProposeContext, startedAt = performance.now()): Promise<Proposal> {
  const { note, schema, assignees, openTasks } = ctx;
  const ownerFreeText = schema.owner?.kind === "rich_text";
  const result = await agent.run({ note, assignees, ownerFreeText, openTasks });
  const checked = guard(result.raw, {
    notePageId: note.pageId,
    markdown: note.markdown,
    meetingDate: note.meetingDate,
    assignees,
    ownerFreeText,
    hasOwnerColumn: Boolean(schema.owner),
    openTasks,
  });
  return {
    note: { pageId: note.pageId, url: note.url, title: note.title, meetingDate: note.meetingDate },
    dataSourceId: schema.dataSourceId,
    ...checked,
    model: "claude-opus-5-5",
    effort: agent.effort,
    usage: result.usage,
    costUsd: costOf(result.usage),
    modelMs: Math.round(result.ms),
    totalMs: Math.round(performance.now() - startedAt),
  };
}
