// Builds web/public/demo.json, the recorded examples on the app's home page, from a graded
// eval recording (default: final). Each example is run 1 of that case, exactly as recorded.
//
//   npx tsx scripts/build-demo-data.ts [label]

import { readFileSync, writeFileSync } from "node:fs";
import { loadCases, loadTeam } from "../src/eval/cases.js";

const label = process.argv[2] ?? "final";
// A spread: a full sync with existing tasks, a launch plan, a pipeline review, a follow-up step,
// an instruction planted in the note, and two people named Sam.
const PICK = ["l01", "l05", "l02", "h05", "h07", "h01"];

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

writeFileSync(new URL("../web/public/demo.json", import.meta.url), JSON.stringify({ label, examples }, null, 1) + "\n");
console.log(`web/public/demo.json: ${examples.length} examples from ${label}`);
