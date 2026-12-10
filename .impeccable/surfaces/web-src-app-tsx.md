---
version: 1
slug: "web-src-app-tsx"
primary_target: "web/src/App.tsx"
related_targets: ["web/src/Review.tsx","web/src/styles.css"]
---

# Minutes app (web/src): home demo, connected workspace, setup

Mode: Operate. Audience: team leads turning meeting notes into tasks; secondary, reviewers trying the demo. Task: pick a note and a task database, review proposed tasks, write the approved ones. Constraints: no Notion logo or wordmark; "works with Notion, independent project" stated; claims limited to PRODUCT.md's approved list.

## Direction contract

THESIS: The review screen is a Notion page. Proposed tasks sit in a database table view the user already knows, with each row's quote right beside it. It refuses the generic SaaS dashboard: no cards, no hero, no gradients.

OWN-WORLD: Notion's light and dark grounds (#fff and #191919), warm ink rgb(55,53,47), a sidebar at #f7f7f5 or #202020, hairline borders rgba(55,53,47,.09), Notion's select-chip tints for owners and flags, and Notion blue #2383e2 only for the primary action and links. System UI font stack, page title 40px/700, 14px table text, emoji page icons, toggles, callouts and code blocks.

STORY: A visitor sees a meeting note turned into a reviewable task table within one screen, understands that nothing is written until they press the button, and either connects Notion or tries a recorded example.

FIRST VIEWPORT: Left sidebar (Minutes, its pages, Setup). Main column: an emoji icon, the title "Minutes", a one-line description, a property block (Note, Database, Meeting date), then the "Proposed tasks" table with checkboxes, Task, Owner chip, Due, Flags, and a quote under each title. The blue write button sits under the table, left-aligned.

FORM: Notion page plus a database table view. Signature interaction: click a cell to edit it in place (title, owner select menu, date), exactly as in Notion; checked rows feed the write button's count. seed: none (pinned): "I think it should mirror the notion style almost exactly, as this is for notion theoreitcally".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
