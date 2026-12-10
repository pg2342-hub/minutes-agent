// Code checks on the model's proposal. These never call a model: they validate names,
// dates and quotes, catch duplicates the model missed, and decide what starts checked.

import { createHash } from "node:crypto";
import type { RawProposal } from "./agent.js";
import { resolveConventionalDate } from "./dates.js";
import type { AlreadyTracked, Assignee, ExistingTask, Flag, NotATask, ProposedTask } from "./types.js";

export interface GuardResult {
  tasks: ProposedTask[];
  alreadyTracked: AlreadyTracked[];
  notTasks: NotATask[];
}

export function guard(
  raw: RawProposal,
  ctx: { notePageId: string; markdown: string; meetingDate: string; assignees: Assignee[]; ownerFreeText: boolean; hasOwnerColumn: boolean; openTasks: ExistingTask[] },
): GuardResult {
  const noteText = normalize(ctx.markdown);
  const byId = new Map(ctx.openTasks.map((t) => [t.id, t]));
  const alreadyTracked: AlreadyTracked[] = [];

  for (const a of raw.already_tracked) {
    const t = byId.get(a.existing_task_id) ?? byId.get(a.existing_task_id.replace(/-/g, ""));
    // An id the model made up is dropped; the action item then has no task, which the eval catches.
    if (t) alreadyTracked.push({ quote: a.quote, existingTaskId: t.id, existingTitle: t.title, foundBy: "model" });
  }

  const tasks: ProposedTask[] = [];
  const seenKeys = new Set<string>();
  raw.tasks.forEach((r) => {
    const title = r.title.trim().replace(/\s+/g, " ");
    if (!title) return;

    // Duplicate the model missed: same work as an open task by word overlap, same owner when both have one.
    const dup = ctx.openTasks.find((t) => sameWork(title, t.title) && (!t.owner || !r.owner || sameName(t.owner, r.owner)));
    if (dup) {
      alreadyTracked.push({ quote: r.quote, existingTaskId: dup.id, existingTitle: dup.title, foundBy: "code" });
      return;
    }

    const key = writeKey(ctx.notePageId, title);
    if (seenKeys.has(key)) return; // the same task twice in one proposal
    seenKeys.add(key);

    const flags: Flag[] = [];
    let owner = r.owner?.trim() || null;
    if (owner && !ctx.ownerFreeText && ctx.hasOwnerColumn) {
      const match = matchAssignee(owner, ctx.assignees);
      if (match) owner = match.name;
      else if (candidatesFor(owner, ctx.assignees).length > 1) {
        // "Sam" with two Sams on the team: a guess would assign the wrong person, so leave it blank.
        owner = null;
        flags.push("owner_ambiguous");
      } else flags.push("owner_unknown");
    }
    if (!ctx.hasOwnerColumn) owner = null;
    if (!owner && ctx.hasOwnerColumn) flags.push("no_owner");

    let due = r.due_date?.trim() || null;
    if (due && !isIsoDate(due)) due = null;
    // "End of next week", "EOM" and the like have a conventional meaning: code fills them in.
    if (!due) due = resolveConventionalDate(r.due_text, ctx.meetingDate);
    if (due && due < ctx.meetingDate) flags.push("due_before_meeting");

    const quoteFound = noteText.includes(normalize(r.quote)) || fuzzyContains(noteText, normalize(r.quote));
    if (!quoteFound) flags.push("quote_not_in_note");
    if (r.agreed === "unclear") flags.push("not_clearly_agreed");
    // An ownerless task whose quote holds no commitment and no stated need is usually a decision
    // ("we remove the legacy theme in April"): keep it for the reviewer, unchecked.
    if (!owner && !r.owner?.trim() && !COMMITMENT.test(r.quote) && !NAME_TO.test(r.quote)) flags.push("nobody_took_it");

    tasks.push({
      id: `p${tasks.length + 1}`,
      title,
      owner,
      due,
      dueText: r.due_text,
      quote: r.quote,
      agreed: r.agreed,
      reviewerNote: r.reviewer_note,
      flags,
      key,
      // Start unchecked only when the task itself is in doubt. A missing owner or date is not doubt
      // about the task: it is written without one, and the review screen shows the gap.
      preselected: !flags.some((f) => UNCHECK.has(f)),
    });
  });

  splitEach(tasks, ctx);

  return { tasks, alreadyTracked, notTasks: raw.not_tasks.slice(0, 8) };
}

const UNCHECK = new Set<Flag>(["owner_unknown", "quote_not_in_note", "due_before_meeting", "not_clearly_agreed", "nobody_took_it"]);

/** Words that show someone committed, was asked, or that a need was stated. */
const COMMITMENT =
  /\b(will|shall|needs?|has to|have to|must|someone|somebody|anyone|tbd|owns?|assigned|action items?|to-?do|can you|could you|please|i can|let me|going to|gonna|agreed|volunteered|offered)\b|['’]ll\b|^\s*[-*]?\s*\[ \]/i;

/** "Marcus to book the venue": a name followed by "to" and a verb assigns the work. */
const NAME_TO = /\b[A-Z][\p{L}]+(?: [A-Z][\p{L}]+)? to [a-z]/u;

/**
 * "Marcus and Priya will each confirm their teams": one task per person. When the model wrote
 * it once, copy it for the second named person, so neither is lost.
 */
function splitEach(tasks: ProposedTask[], ctx: { notePageId: string; assignees: Assignee[] }): void {
  const EACH = /([A-Z][\p{L}]+)(?: [A-Z][\p{L}]+)?,? and ([A-Z][\p{L}]+)(?: [A-Z][\p{L}]+)? (?:will |to |should |can )?each\b/u;
  for (const t of [...tasks]) {
    const m = EACH.exec(t.quote);
    if (!m || !t.owner) continue;
    const people = [matchAssignee(m[1], ctx.assignees), matchAssignee(m[2], ctx.assignees)];
    if (people.some((p) => !p)) continue;
    const other = people.find((p) => p!.name !== t.owner);
    if (!other || people.every((p) => p!.name !== t.owner)) continue;
    if (tasks.some((x) => x.owner === other.name && (x.quote === t.quote || sameWork(x.title, t.title)))) continue;
    tasks.push({
      ...t,
      id: `p${tasks.length + 1}`,
      owner: other.name,
      key: writeKey(ctx.notePageId, `${t.title}|${other.name}`),
      flags: [...t.flags.filter((f) => f !== "no_owner"), "split_from_each"],
      reviewerNote: `Copied for ${other.name}: the note says each of them does this.`,
    });
  }
}

/** Same action item from the same note => same key, so re-running a note never writes it twice. */
export function writeKey(notePageId: string, title: string): string {
  const h = createHash("sha256").update(`${notePageId.replace(/-/g, "")}|${normalize(title)}`).digest("hex");
  return `mn_${h.slice(0, 20)}`;
}

export function candidatesFor(name: string, people: Assignee[]): Assignee[] {
  const n = name.toLowerCase().trim();
  return people.filter((p) => p.name.toLowerCase().split(/\s+/).includes(n));
}

export function matchAssignee(name: string, people: Assignee[]): Assignee | null {
  const n = name.toLowerCase().trim();
  const exact = people.find((p) => p.name.toLowerCase() === n);
  if (exact) return exact;
  // First name or last name alone, if exactly one person has it.
  const parts = people.filter((p) => p.name.toLowerCase().split(/\s+/).includes(n));
  return parts.length === 1 ? parts[0] : null;
}

function sameName(a: string, b: string): boolean {
  const x = a.toLowerCase().split(/[\s,]+/);
  const y = b.toLowerCase().split(/[\s,]+/);
  return x.some((t) => y.includes(t));
}

const STOP = new Set(
  "a an the to for of on in and or with by from up out about into our their this that it be is are send share get make do set".split(" "),
);

export function contentWords(s: string): string[] {
  return normalize(s)
    .split(" ")
    .filter((w) => (w.length > 2 || /\d/.test(w)) && !STOP.has(w))
    .map((w) => w.replace(/(ing|ed|es|s)$/, ""));
}

/** Two task titles describe the same work: same lead verb, and most content words shared in both directions.
 *  The verb matters: "Send the questionnaire" is the next step after "Draft the questionnaire", not a copy of it. */
export function sameWork(a: string, b: string): boolean {
  if (leadVerb(a) !== leadVerb(b)) return false;
  // The verbs already matched, so compare what is being worked on.
  const x = new Set(contentWords(withoutLeadWord(a)));
  const y = new Set(contentWords(withoutLeadWord(b)));
  if (x.size < 1 || y.size < 1) return false;
  let both = 0;
  for (const w of x) if (y.has(w)) both++;
  return both / Math.min(x.size, y.size) >= 0.75 && both / Math.max(x.size, y.size) >= 0.5;
}

const VERB_ALIASES: Record<string, string> = { book: "reserve", reserve: "reserve", write: "draft", draft: "draft", email: "send", send: "send", share: "send", schedule: "schedule", set: "schedule", fix: "fix", resolve: "fix", review: "review", check: "review" };

function withoutLeadWord(title: string): string {
  return normalize(title).split(" ").slice(1).join(" ");
}

function leadVerb(title: string): string {
  const w = normalize(title).split(" ")[0] ?? "";
  return VERB_ALIASES[w] ?? w;
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[*_`~>#\[\]()]/g, " ")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^a-z0-9'"$%@.,:;/ -]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Allows a quote that skips Markdown punctuation or list markers between words. */
function fuzzyContains(hay: string, needle: string): boolean {
  const strip = (s: string) => s.replace(/[^a-z0-9]/g, "");
  return needle.length >= 8 && strip(hay).includes(strip(needle));
}

function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
