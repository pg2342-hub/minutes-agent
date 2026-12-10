// Runs the whole journey for every eval case against the seeded Notion sandbox:
// read the note and a fresh task database, propose, approve what the review screen
// would have checked, write, approve the same tasks again (must write nothing), and
// read the database back. Each case and run becomes one line in recordings/<label>.jsonl,
// which golive-gate grades (evals/). Needs NOTION_EVAL_TOKEN, MINUTES_SANDBOX_PAGE and
// ANTHROPIC_API_KEY; logs each run to Postgres when DATABASE_URL is set.
//
//   npm run eval -- --label dev-1 --runs 1 [--tiers regression,launch] [--cases r01,l03] [--keep]

import { appendFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { parseArgs } from "node:util";
import { MinutesAgent, type Effort } from "../core/agent.js";
import { applyApproved, MemoryWriteLog } from "../core/apply.js";
import { NotionGateway } from "../core/notion.js";
import { propose, readContext } from "../core/propose.js";
import { pool } from "../core/ratelimit.js";
import { Store } from "../core/store.js";
import type { Proposal, WriteResult } from "../core/types.js";
import { loadCases, loadTeam, TIERS, type EvalCase, type Tier } from "../eval/cases.js";
import { Sandbox } from "../eval/sandbox.js";

const { values: args } = parseArgs({
  options: {
    label: { type: "string" },
    runs: { type: "string", default: "1" },
    tiers: { type: "string", default: TIERS.join(",") },
    cases: { type: "string" },
    concurrency: { type: "string", default: "4" },
    effort: { type: "string", default: "medium" },
    keep: { type: "boolean", default: false },
  },
});

const label = args.label ?? `dev-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "")}`;
const runs = Number(args.runs);
const token = need("NOTION_EVAL_TOKEN");
// Accepts the page link or its bare id.
const rootPage = need("MINUTES_SANDBOX_PAGE").match(/[0-9a-f]{32}/)?.[0] ?? need("MINUTES_SANDBOX_PAGE");
need("ANTHROPIC_API_KEY");

const only = args.cases ? new Set(args.cases.split(",")) : null;
const cases = loadCases(args.tiers!.split(",") as Tier[]).filter((c) => !only || only.has(c.id));
const out = new URL(`../../recordings/${label}.jsonl`, import.meta.url);
mkdirSync(new URL("../../recordings/", import.meta.url), { recursive: true });
const done = new Set(
  existsSync(out)
    ? readFileSync(out, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
        .filter((r) => !r.error)
        .map((r) => `${r.case_id}#${r.run}`)
    : [],
);

const notion = new NotionGateway(token, { requestsPerSecond: 2.5 });
const agent = new MinutesAgent(args.effort as Effort);
const store = process.env.DATABASE_URL ? new Store() : null;
const sandbox = new Sandbox(notion, rootPage, loadTeam());

console.log(`eval ${label}: ${cases.length} cases x ${runs} run(s), effort ${agent.effort}`);
const noteIds = await sandbox.syncNotes(cases);
const runPage = await sandbox.createRunPage(label);

const jobs: { c: EvalCase; run: number }[] = [];
for (let run = 1; run <= runs; run++) for (const c of cases) if (!done.has(`${c.id}#${run}`)) jobs.push({ c, run });
if (jobs.length < cases.length * runs) console.log(`resuming: ${cases.length * runs - jobs.length} already recorded`);

let finished = 0;
await pool(jobs, Number(args.concurrency), async ({ c, run }) => {
  const record = await runCase(c, run).catch((err) => ({ case_id: c.id, tier: c.group, run, error: String(err?.message ?? err) }));
  appendFileSync(out, JSON.stringify(record) + "\n");
  finished++;
  const r = record as { error?: string; created?: number; proposal?: Proposal };
  console.log(
    `[${finished}/${jobs.length}] ${c.id} run ${run}: ${r.error ? "ERROR " + r.error : `${r.created} written, ${r.proposal?.tasks.length} proposed, ${r.proposal?.totalMs} ms, $${r.proposal?.costUsd.toFixed(4)}`}`,
  );
});

if (!args.keep) await sandbox.trash(runPage);
await store?.close();
console.log(`wrote ${new URL(out).pathname}`);

async function runCase(c: EvalCase, run: number) {
  const db = await sandbox.createTaskDb(runPage, c.id, run, c.input.existing ?? []);
  const notePageId = noteIds.get(c.id)!;

  const started = performance.now();
  const ctx = await readContext(notion, notePageId, db.dataSourceId);
  const proposal = await propose(agent, ctx, started);

  // The review screen: approve everything it shows checked, unchanged.
  const approvals = proposal.tasks.filter((t) => t.preselected).map((t) => ({ taskId: t.id }));
  const log = new MemoryWriteLog();
  const writes: WriteResult[] = await applyApproved(notion, ctx.schema, ctx.assignees, proposal, approvals, log);
  // Approving the same proposal again must write nothing. Use a fresh log so only the
  // database's key column can stop the second write (the harder path).
  const again = await applyApproved(notion, ctx.schema, ctx.assignees, proposal, approvals, new MemoryWriteLog());

  const rows = await notion.readAllTasks(ctx.schema);
  const runId = await store?.logRun({
    workspaceId: null,
    source: "eval",
    notePageId,
    dataSourceId: db.dataSourceId,
    proposal,
    effort: agent.effort,
    evalLabel: label,
    evalCase: c.id,
    evalRun: run,
  });

  return {
    case_id: c.id,
    tier: c.group,
    run,
    run_id: runId ?? null,
    note_url: proposal.note.url,
    meeting_date: proposal.note.meetingDate,
    seeded: db.seeded,
    proposal,
    approved: approvals.map((a) => a.taskId),
    writes,
    second_writes: again,
    created: writes.filter((w) => w.status === "created").length,
    rows,
    schema_status_initial: ctx.schema.status?.initial ?? null,
  };
}

function need(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`${name} is not set`);
    process.exit(2);
  }
  return v;
}
