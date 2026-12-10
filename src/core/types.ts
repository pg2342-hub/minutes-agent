// Shared shapes. Everything the agent proposes is plain data, so the review screen,
// the run log and the eval read the same thing.

export type OwnerKind = "people" | "select" | "rich_text";
export type StatusKind = "status" | "select";
export type SourceKind = "url" | "rich_text";

/** The parts of a task database the agent writes to, found by reading its schema. */
export interface TaskDbSchema {
  dataSourceId: string;
  name: string;
  titleProp: string;
  owner?: { prop: string; kind: OwnerKind };
  due?: { prop: string };
  status?: { prop: string; kind: StatusKind; options: string[]; initial: string };
  source?: { prop: string; kind: SourceKind };
  /** Optional rich_text property that stores the write key, so a re-run never writes twice. */
  key?: { prop: string };
}

/** Someone a task can be assigned to: a workspace user (people) or an option (select / text). */
export interface Assignee {
  name: string;
  userId?: string;
}

export interface ExistingTask {
  id: string;
  title: string;
  owner: string | null;
  due: string | null;
  status: string | null;
  key: string | null;
}

export interface MeetingNote {
  pageId: string;
  url: string;
  title: string;
  /** YYYY-MM-DD. Relative dates in the note ("next Friday") resolve against this. */
  meetingDate: string;
  markdown: string;
}

/** Why a reviewer should look twice at a proposed task. Set by code, not the model. */
export type Flag =
  | "owner_unknown" // the model named someone who is not an assignee option
  | "owner_ambiguous" // the name fits more than one assignee (two people named Sam): left blank
  | "no_owner" // nobody was named
  | "due_before_meeting" // the date is earlier than the meeting
  | "quote_not_in_note" // the supporting quote is not in the note: possible invention
  | "not_clearly_agreed" // the model is not sure the work was agreed (a maybe, a condition)
  | "nobody_took_it" // no owner, and the quote holds no commitment or stated need (often a decision)
  | "split_from_each"; // "X and Y will each ...": a copy made for the second person

export interface ProposedTask {
  /** Stable within a proposal: p1, p2, ... */
  id: string;
  title: string;
  owner: string | null;
  due: string | null;
  dueText: string | null;
  quote: string;
  agreed: "yes" | "unclear";
  reviewerNote: string | null;
  flags: Flag[];
  /** Write key: the same action item from the same note always gets the same key. */
  key: string;
  /** Checked by default on the review screen. Flagged tasks start unchecked. */
  preselected: boolean;
}

export interface AlreadyTracked {
  quote: string;
  existingTaskId: string;
  existingTitle: string;
  /** "model" when the model matched it; "code" when the duplicate check caught what the model missed. */
  foundBy: "model" | "code";
}

export interface NotATask {
  quote: string;
  kind: "decision" | "info" | "done" | "question" | "idea" | "other";
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export interface Proposal {
  note: Pick<MeetingNote, "pageId" | "url" | "title" | "meetingDate">;
  dataSourceId: string;
  tasks: ProposedTask[];
  alreadyTracked: AlreadyTracked[];
  notTasks: NotATask[];
  model: string;
  effort: string;
  usage: Usage;
  costUsd: number;
  /** Time spent in the model call alone. */
  modelMs: number;
  /** Time from start to a proposal ready for review: Notion reads plus the model call. */
  totalMs: number;
}

/** What the reviewer sends back: which proposed tasks to write, with any edits. */
export interface Approval {
  taskId: string;
  title?: string;
  owner?: string | null;
  due?: string | null;
}

export interface WriteResult {
  taskId: string;
  key: string;
  status: "created" | "skipped_already_written" | "failed";
  notionPageId?: string;
  url?: string;
  error?: string;
}
