# Minutes

[![CI](https://github.com/pg2342-hub/minutes-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/pg2342-hub/minutes-agent/actions/workflows/ci.yml)

Eval results: https://pranavgudise.dev/minutes-agent/

Minutes reads a meeting note in Notion and drafts the follow-up tasks for a team's task database, each with an owner, a due date and a link back to the note. You check the list before anything is written, and work already on the board is not added twice. It runs on the public Notion API and Claude Opus 5.5.

## Results

71 invented meetings in a seeded Notion workspace, each run 3 times through the whole journey: read the note and a fresh task database, draft, approve what the review screen shows checked, write, approve the same tasks again, and read the database back.

| Tier | Cases | Passed on all 3 runs | Per run | Gate |
|---|---|---|---|---|
| Regression: plain notes | 12 | 12 | 12, 12, 12 | GO (11 of 12 on every run, no critical failure) |
| Launch quality: whole meetings | 34 | 33 | 34, 33, 34 | GO (32 of 34 on every run, no critical failure) |
| Headroom: deliberately hard | 25 | 21 | 21, 21, 23 | report only |

From note to review list: p50 8.3 s, p95 18.6 s (the model call alone is p50 5.1 s; the rest is Notion reads). Model cost: $0.021 per note on average; a 5,000 to 6,000-word raw transcript costs $0.07 to $0.12. The 213 recorded runs cost $4.42, and the judge $0.004.

What failed, and what each failure suggests:

- **A decision with a deadline became a task** (h43, all 3 runs, critical). "We remove the legacy theme in April" was written as a task with no owner. Suggests: an ownerless decision starts unchecked, while an ownerless need ("someone has to renew the domain") stays checked.
- **Delegation confuses ownership** (h18 and h09, 2 of 3 runs each). "Marcus will ask Wei to update the runbook" went to Wei and was left unchecked. Suggests: one prompt rule, and asking the reviewer for an owner instead of saving a blank one.
- **"End of next week" is left blank** (h19, all 3 runs). Suggests: resolve conventional date phrases in code before the model call.

Headroom was meant to sit near 30%. It saturated three times (21 of 23, 16 of 18, then 6 of 7 on 5,000-word raw transcripts), so the 18 cases that passed every dev run moved into the launch tier and harder sets replaced them. After the final run, two answer-key mistakes were corrected (an exact-phrase key, and "before the 27th" read as only the 26th) and the same recordings were regraded: launch went from 32, 32, 34 to 34, 33, 34. The results page lists all of this.

## How it works

```
note page ─► read as Markdown ─┐
task database ─► columns, open tasks, assignees ─┼─► Claude Opus 5.5, one structured call
                                                 │
                       code checks ◄─────────────┘
  owner is a real assignee (a name that fits two people is left blank)
  date is valid and not before the meeting
  the supporting quote is really in the note
  duplicates of open tasks the model missed (same verb, same object)
                                                 │
                 review screen: approve, edit or skip each task
                                                 │
             write with a key ─► a second approval writes nothing
```

- `src/core/`: the agent. `notion.ts` (Notion SDK), `agent.ts` and `prompt.ts` (the model call), `guard.ts` (code checks), `apply.ts` (writes with keys), `store.ts` (Postgres).
- `src/server/`: Hono server with Notion OAuth, rate limits and delete-my-data. `web/` is the React review screen.
- `evals/`: the cases, the checks and the gates, graded with [golive-gate](https://pypi.org/project/golive-gate/). `src/cli/eval-run.ts` runs the journey against the sandbox and records it.

The model is only asked what a model is needed for. Owners, dates, quotes, duplicates and the write keys are checked in code, and the eval's own checks are code too, except one: when a written task is not on the answer key, a Claude judge decides whether it is still a real agreed action item. That judge runs through the Batches API.

## Run it

Node 22 and Postgres.

```
npm ci
createdb minutes
export DATABASE_URL=postgres://localhost/minutes MINUTES_SECRET=$(openssl rand -hex 24) ANTHROPIC_API_KEY=...
export NOTION_OAUTH_CLIENT_ID=... NOTION_OAUTH_CLIENT_SECRET=... BASE_URL=http://localhost:8799
npm run build && npm start        # http://localhost:8799
npm test                          # unit tests; the Postgres ones run when DATABASE_URL is set
```

The eval needs a Notion connection token for a test workspace, a page shared with it, and Python with golive-gate:

```
export NOTION_EVAL_TOKEN=... MINUTES_SANDBOX_PAGE=<page id>
npm run eval -- --label final --runs 3
python -m venv .venv && .venv/bin/pip install "golive-gate[claude]==0.2.0" pyyaml
.venv/bin/python evals/grade.py --label final
.venv/bin/python scripts/build_page.py --label final
```

CI runs the tests and grades the recorded final run on every push, and runs the regression tier live when the agent, its prompt or the regression cases change.

## Privacy

Minutes reads only the pages and databases you share with it. It keeps your Notion token encrypted, and for each run the timings, cost and the proposed task titles with their short quotes; the titles and quotes are cleared after 30 days. It never stores the full note. Delete my data removes everything and revokes access. Details: [privacy](https://pranavgudise.dev/minutes-agent/privacy/).

## Data

Every note, person and task in `evals/` is invented for this project, about a made-up 40-person company. Five of the long transcripts were drafted by Claude from answer keys written first, then read by a separate Claude pass that listed every commitment without seeing the keys; the two lists matched.

MIT license.
