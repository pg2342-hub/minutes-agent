// Loads the eval cases (evals/cases/*.yml) and the invented team.

import { readFileSync } from "node:fs";
import { parse } from "yaml";

export interface SeedTask {
  ref: string;
  title: string;
  owner: string | null;
  due: string | null;
  status?: string;
}

export interface EvalCase {
  id: string;
  group: "regression" | "launch" | "headroom";
  title: string;
  input: {
    meeting: { title: string; date: string };
    note: string;
    /** A long note kept in its own file, relative to evals/ (used instead of note). */
    note_file?: string;
    /** A shared background board from evals/boards/<name>.yml, seeded before existing. */
    board?: string;
    existing?: SeedTask[];
  };
  expected: unknown;
}

export const TIERS = ["regression", "launch", "headroom"] as const;
export type Tier = (typeof TIERS)[number];

const root = new URL("../../evals/", import.meta.url);

export function loadCases(tiers: readonly Tier[] = TIERS): EvalCase[] {
  return tiers.flatMap((t) => {
    const doc = parse(readFileSync(new URL(`cases/${t}.yml`, root), "utf8"), { version: "1.2" }) as { cases: EvalCase[] };
    return doc.cases.map((c) => ({
      ...c,
      input: {
        ...c.input,
        note: c.input.note_file ? readFileSync(new URL(c.input.note_file, root), "utf8") : c.input.note,
        // YAML reads 2026-03-04 as a string under the 1.2 core schema; normalize anyway.
        meeting: { ...c.input.meeting, date: String(c.input.meeting.date).slice(0, 10) },
        existing: [...(c.input.board ? loadBoard(c.input.board) : []), ...(c.input.existing ?? [])].map((e) => ({
          ...e,
          due: e.due ? String(e.due).slice(0, 10) : null,
        })),
      },
    }));
  });
}

export function loadTeam(): string[] {
  const doc = parse(readFileSync(new URL("team.yml", root), "utf8")) as { owners: string[] };
  return doc.owners;
}

function loadBoard(name: string): SeedTask[] {
  const doc = parse(readFileSync(new URL(`boards/${name}.yml`, root), "utf8")) as { tasks: SeedTask[] };
  return doc.tasks;
}
