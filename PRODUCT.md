# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Team leads who run meetings: product, engineering and operations leads whose team already tracks work in a Notion task database. Right after a meeting they turn the notes into assigned tasks, usually in under a minute, and they want nothing written to the team's board that they did not approve. (Confirmed by Pranav, 2026-12-10.)

Secondary: someone evaluating the build (a reviewer or hiring manager) who uses the no-sign-in demo and the results page.

## Product Purpose

Minutes reads a meeting note in Notion and drafts the follow-up tasks for the team's task database, each with an owner, a due date and a link back to the note. A person checks the list, edits or skips tasks, and only then are they written. Success: every agreed action item lands on the board once, with the right owner and date, and nothing else does.

## Positioning

Review before any write, never a duplicate: the agent proposes, code checks every name, date and quote against the note and the board, and a write key means approving twice writes nothing. Its quality is measured in public on a three-tier eval of 71 meetings (results page).

## Operating Context

- Lives next to Notion: the user's notes and task databases are Notion pages and databases shared with the Minutes connection through Notion's OAuth.
- One flow: pick a meeting note, pick the task database, review the proposed tasks, write.
- A no-sign-in demo shows recorded runs and drafts tasks from a pasted note (nothing is written).
- A setup page (/setup) checks the deployment's configuration for the operator.

## Capabilities and Constraints

- Owner columns may be Notion people, select or text properties; status may be a status or select property; a URL or text column links back to the note; an optional "Minutes key" text column stores write keys.
- Notes up to 60,000 characters. Rate limits: 20 notes an hour per workspace, 5 demo previews an hour per visitor.
- Flags shown to the reviewer: owner not in the database, name fits more than one person, no owner, date before the meeting, quote not found in the note, may not have been agreed.
- Privacy: token encrypted; proposed titles and quotes kept 30 days; full notes never stored; delete-my-data revokes access.

## Brand Commitments

- Name: Minutes. Independent project by Pranav Gudise; not made by or affiliated with Notion or Anthropic, and the UI says so.
- The interface mirrors Notion's design language closely so it feels native next to Notion (Pranav, 2026-12-10). It never uses Notion's logo or wordmark or implies Notion made it.
- Claims the app may make (Pranav, 2026-12-10): it is an independent project; it is open source under MIT (link the repo); it is built on Claude Opus 5.5; its eval numbers, linking to the results page.

## Evidence on Hand

- Eval results: https://pranavgudise.dev/minutes-agent/ (regression 12 of 12, launch 33 of 34, headroom 21 of 25 on all 3 runs; p50 8.3 s; $0.021 per note).
- Recorded demo examples: web/public/demo.json (from the final run, invented team and notes).
- No real customers, users, testimonials or usage numbers exist. Never invent them.

## Product Principles

1. Nothing is written without the person's approval, and the screen makes the approval obvious.
2. Show why: every proposed task carries the quote from the note it came from.
3. Doubt is visible, not hidden: flags explain what to check. Doubts about the task itself (may not be agreed, nobody took it on, quote not in the note, owner not in the database, date before the meeting) are orange and start unchecked. Gaps (no owner, a name that fits two people, a copy made for each person) are gray notes: the task is still written, with that field blank for the reviewer to fill in, because dropping a real task is worse than writing it without an owner.
4. Feel native to Notion; get out of the way.
