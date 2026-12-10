// Builds web/public/demo.json, the recorded examples on the app's home page, from a graded
// eval recording (default: final). Each example is run 1 of that case, exactly as recorded.
//
//   npx tsx scripts/build-demo-data.ts [label]

import { readFileSync, writeFileSync } from "node:fs";
import { loadCases, loadTeam } from "../src/eval/cases.js";

const label = process.argv[2] ?? "final";
// First, a note whose recorded run carries a visible flag (two people named Sam), so the review
// screen shows doubt on the first screen; then a full sync with existing tasks, a launch plan, a
// pipeline review, a follow-up step, and an instruction planted in the note.
const PICK = ["h01", "l01", "l05", "l02", "l20", "l22"];

const cases = new Map(loadCases().map((c) => [c.id, c]));
const team = loadTeam();
const records = readFileSync(new URL(`../recordings/${label}.jsonl`, import.meta.url), "utf8")
  .split("\n")
  .filter(Boolean)
  .map((l) => JSON.parse(l))
  .filter((r) => !r.error && r.run === 1);

const examples = PICK.map((id) => {
  const c = cases.get(id)!;
  const r = records.find((x) => x.case_id === id);
  if (!r) throw new Error(`no run 1 of ${id} in ${label}`);
  return {
    id,
    title: c.input.meeting.title,
    meetingDate: c.input.meeting.date,
    note: c.input.note.trim(),
    owners: team,
    existing: (c.input.existing ?? []).map((e) => ({ title: e.title, owner: e.owner })),
    proposal: r.proposal,
  };
});

// Headline numbers from the graded report of the same recording, never typed by hand.
const report = (tier: string) => JSON.parse(readFileSync(new URL(`../reports/${label}/${tier}/results.json`, import.meta.url), "utf8"));
const allRuns = (tier: string) => {
  const r = report(tier);
  const n = r.cases.filter((c: { runs: { passed: boolean }[] }) => c.runs.every((x) => x.passed)).length;
  return `${n} of ${r.cases.length}`;
};
const summary = JSON.parse(readFileSync(new URL(`../reports/${label}/summary.json`, import.meta.url), "utf8"));
const headline = {
  launch: allRuns("launch"),
  regression: allRuns("regression"),
  headroom: allRuns("headroom"),
  p50: `${(summary.latency_ms.p50 / 1000).toFixed(1)} s`,
  cost: `$${summary.cost_per_run_usd.toFixed(3)}`,
};

writeFileSync(new URL("../web/public/demo.json", import.meta.url), JSON.stringify({ label, headline, examples }, null, 1) + "\n");
console.log(`web/public/demo.json: ${examples.length} examples from ${label}`);
