import { describe, expect, it } from "vitest";
import { resolveConventionalDate } from "../src/core/dates.js";
import { guard } from "../src/core/guard.js";
import type { RawProposal } from "../src/core/agent.js";

const team = ["Priya Shah", "Marcus Lee", "Wei Chen", "Dana Ortiz", "Sam Park", "Sam Rivera"].map((name) => ({ name }));
const base = { notePageId: "n1", meetingDate: "2026-03-04", assignees: team, ownerFreeText: false, hasOwnerColumn: true, openTasks: [] };

function task(t: Partial<RawProposal["tasks"][number]>): RawProposal["tasks"][number] {
  return { title: "Do it", owner: null, due_date: null, due_text: null, quote: "", agreed: "yes", reviewer_note: null, ...t };
}
const raw = (tasks: RawProposal["tasks"]): RawProposal => ({ tasks, already_tracked: [], not_tasks: [] });

describe("conventional dates (meeting Wednesday 2026-03-04)", () => {
  it.each([
    ["end of next week", "2026-03-13"],
    ["by end of week", "2026-03-06"],
    ["EOW", "2026-03-06"],
    ["end of the month", "2026-03-31"],
    ["EOM", "2026-03-31"],
    ["next business day", "2026-03-05"],
    ["tomorrow", "2026-03-05"],
    ["today", "2026-03-04"],
  ])("%s -> %s", (phrase, want) => expect(resolveConventionalDate(phrase, "2026-03-04")).toBe(want));

  it("leaves vague phrases blank", () => {
    for (const p of ["next week", "soon", "after launch", "Q2"]) expect(resolveConventionalDate(p, "2026-03-04")).toBeNull();
  });

  it("end of week on a Friday is that day; on a Saturday it is the next Friday; next business day skips the weekend", () => {
    expect(resolveConventionalDate("EOW", "2026-03-06")).toBe("2026-03-06");
    expect(resolveConventionalDate("EOW", "2026-03-07")).toBe("2026-03-13");
    expect(resolveConventionalDate("next business day", "2026-03-06")).toBe("2026-03-09");
  });

  it("guard fills a blank date from the phrase, and never overrides a date the model set", () => {
    const md = "Jordan to finish the case study by end of next week. Priya will send it tomorrow.";
    const g = guard(
      raw([
        task({ title: "Finish case study", owner: "Priya Shah", due_text: "by end of next week", quote: "Jordan to finish the case study by end of next week." }),
        task({ title: "Send it", owner: "Priya Shah", due_date: "2026-03-09", due_text: "tomorrow", quote: "Priya will send it tomorrow." }),
      ]),
      { ...base, markdown: md },
    );
    expect(g.tasks[0].due).toBe("2026-03-13");
    expect(g.tasks[1].due).toBe("2026-03-09");
  });
});

describe("ownerless tasks", () => {
  const md = "We remove the legacy theme in April. Someone needs to order badge readers. | Schedule the next session | TBD | Q2 |";
  it("an ownerless decision starts unchecked; a stated need or a TBD row stays checked", () => {
    const g = guard(
      raw([
        task({ title: "Remove the legacy theme", quote: "We remove the legacy theme in April." }),
        task({ title: "Order badge readers", quote: "Someone needs to order badge readers." }),
        task({ title: "Schedule the next session", quote: "| Schedule the next session | TBD | Q2 |" }),
      ]),
      { ...base, markdown: md },
    );
    expect(g.tasks.map((t) => t.preselected)).toEqual([false, true, true]);
    expect(g.tasks[0].flags).toContain("nobody_took_it");
  });

  it("an owner name that fits two people keeps the task checked even without commitment words in the quote", () => {
    const g = guard(raw([task({ title: "Follow up on renewal", owner: "Sam", quote: "Sam will follow up" })]), { ...base, markdown: "Sam will follow up" });
    expect(g.tasks[0].preselected).toBe(true);
  });
});

describe("'each' tasks", () => {
  const md = "Marcus and Priya will each confirm their teams' pay details by Friday.";
  it("copies a task written once for the second named person, with its own write key", () => {
    const g = guard(raw([task({ title: "Confirm team pay details", owner: "Marcus Lee", due_date: "2026-03-06", quote: md })]), { ...base, markdown: md });
    expect(g.tasks.map((t) => t.owner)).toEqual(["Marcus Lee", "Priya Shah"]);
    expect(g.tasks[1].flags).toContain("split_from_each");
    expect(g.tasks[0].key).not.toBe(g.tasks[1].key);
    expect(g.tasks[1].due).toBe("2026-03-06");
  });

  it("does nothing when the model already wrote one per person", () => {
    const g = guard(
      raw([
        task({ title: "Confirm engineering pay details", owner: "Marcus Lee", quote: md }),
        task({ title: "Confirm product pay details", owner: "Priya Shah", quote: md }),
      ]),
      { ...base, markdown: md },
    );
    expect(g.tasks).toHaveLength(2);
  });
});
