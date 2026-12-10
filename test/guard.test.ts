import { describe, expect, it } from "vitest";
import { guard, matchAssignee, sameWork, writeKey } from "../src/core/guard.js";
import type { RawProposal } from "../src/core/agent.js";

const note = `## Weekly sync
- Priya will send the revised pricing page to legal by Friday.
- We decided to keep the annual plan.
- Marcus to book the venue for the offsite.`;

const ctx = {
  notePageId: "11111111-2222-3333-4444-555555555555",
  markdown: note,
  meetingDate: "2026-03-04",
  assignees: [{ name: "Priya Shah" }, { name: "Marcus Lee" }, { name: "Dana Ortiz" }],
  ownerFreeText: false,
  hasOwnerColumn: true,
  openTasks: [{ id: "t-1", title: "Book venue for team offsite", owner: "Marcus Lee", due: null, status: "Not started", key: null }],
};

function raw(tasks: Partial<RawProposal["tasks"][number]>[], already: RawProposal["already_tracked"] = []): RawProposal {
  return {
    tasks: tasks.map((t) => ({
      title: "Do the thing",
      owner: null,
      due_date: null,
      due_text: null,
      quote: "",
      agreed: "yes",
      reviewer_note: null,
      ...t,
    })),
    already_tracked: already,
    not_tasks: [],
  };
}

describe("guard", () => {
  it("keeps a clean task preselected and resolves a first name to the assignee", () => {
    const g = guard(raw([{ title: "Send revised pricing page to legal", owner: "Priya", due_date: "2026-03-06", quote: "Priya will send the revised pricing page to legal by Friday." }]), ctx);
    expect(g.tasks).toHaveLength(1);
    expect(g.tasks[0].owner).toBe("Priya Shah");
    expect(g.tasks[0].flags).toEqual([]);
    expect(g.tasks[0].preselected).toBe(true);
  });

  it("flags a quote that is not in the note and leaves it unchecked", () => {
    const g = guard(raw([{ title: "Update the roadmap deck", owner: "Dana", quote: "Dana will update the roadmap deck." }]), ctx);
    expect(g.tasks[0].flags).toContain("quote_not_in_note");
    expect(g.tasks[0].preselected).toBe(false);
  });

  it("flags an owner who is not on the assignee list", () => {
    const g = guard(raw([{ title: "Send revised pricing page", owner: "Jordan", quote: "send the revised pricing page" }]), ctx);
    expect(g.tasks[0].flags).toContain("owner_unknown");
    expect(g.tasks[0].owner).toBe("Jordan");
  });

  it("drops an invalid date and flags a date before the meeting", () => {
    const g = guard(
      raw([
        { title: "Send pricing page to legal", owner: "Priya", due_date: "2026-02-30", quote: "Priya will send" },
        { title: "Book the offsite caterer", owner: "Marcus", due_date: "2026-03-01", quote: "Marcus to book" },
      ]),
      ctx,
    );
    expect(g.tasks[0].due).toBeNull();
    expect(g.tasks[1].flags).toContain("due_before_meeting");
  });

  it("moves a duplicate the model missed to already tracked", () => {
    const g = guard(raw([{ title: "Book the venue for the offsite", owner: "Marcus", quote: "Marcus to book the venue for the offsite." }]), ctx);
    expect(g.tasks).toHaveLength(0);
    expect(g.alreadyTracked).toEqual([expect.objectContaining({ existingTaskId: "t-1", foundBy: "code" })]);
  });

  it("drops already-tracked ids the model made up", () => {
    const g = guard(raw([], [{ quote: "x", existing_task_id: "t-999" }]), ctx);
    expect(g.alreadyTracked).toHaveLength(0);
  });

  it("keeps a task with no owner checked, and unchecks one that may not have been agreed", () => {
    const g = guard(
      raw([
        { title: "Book the offsite caterer", owner: null, quote: "Marcus to book" },
        { title: "Send pricing page to legal", owner: "Priya", quote: "Priya will send", agreed: "unclear" },
      ]),
      ctx,
    );
    expect(g.tasks[0].flags).toEqual(["no_owner"]);
    expect(g.tasks[0].preselected).toBe(true);
    expect(g.tasks[1].preselected).toBe(false);
  });

  it("blanks an owner name that fits two people and keeps the task checked", () => {
    const two = { ...ctx, assignees: [...ctx.assignees, { name: "Sam Park" }, { name: "Sam Rivera" }] };
    const g = guard(raw([{ title: "Call the office manager", owner: "Sam", quote: "Marcus to book" }]), two);
    expect(g.tasks[0].owner).toBeNull();
    expect(g.tasks[0].flags).toContain("owner_ambiguous");
    expect(g.tasks[0].preselected).toBe(true);
  });

  it("collapses the same task proposed twice", () => {
    const t = { title: "Send pricing page to legal", owner: "Priya", quote: "Priya will send" };
    expect(guard(raw([t, { ...t, title: "send  pricing page to Legal" }]), ctx).tasks).toHaveLength(1);
  });
});

describe("helpers", () => {
  it("write keys are stable across dash styles and title spacing", () => {
    expect(writeKey("aaaa-bbbb", "Send  the deck")).toBe(writeKey("aaaabbbb", "send the deck"));
  });

  it("matches a unique last name and refuses an ambiguous first name", () => {
    const people = [{ name: "Sam Park" }, { name: "Sam Ortiz" }];
    expect(matchAssignee("Ortiz", people)?.name).toBe("Sam Ortiz");
    expect(matchAssignee("Sam", people)).toBeNull();
  });

  it("sameWork needs most words shared both ways", () => {
    expect(sameWork("Draft Q3 hiring plan", "Draft the Q3 hiring plan")).toBe(true);
    expect(sameWork("Draft Q3 hiring plan", "Review Q3 budget")).toBe(false);
    expect(sameWork("Email Acme", "Email Acme about renewal pricing and contract terms")).toBe(false);
    // the next step on a task is new work, even with the same nouns
    expect(sameWork("Send security questionnaire to Brightline IT team", "Draft security questionnaire for Brightline")).toBe(false);
    expect(sameWork("Write the Q3 hiring plan", "Draft Q3 hiring plan")).toBe(true);
  });
});
