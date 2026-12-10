# Headroom tier: GO

Agent `minutes_eval:recorded_agent`, 25 cases, 3 run(s).

- every rule held on all 3 run(s), no critical failures

## Pass counts by run

| Run | Passed | Critical failures |
|---|---|---|
| 1 | 21 of 25 | 1 |
| 2 | 21 of 25 | 1 |
| 3 | 23 of 25 | 1 |

Agent cost 2.4329 USD, judge cost 0.0000 USD, mean latency 10782.8 ms per case.

## Cases

| Case | Group | Result | Failed checks |
|---|---|---|---|
| Two people named Sam | headroom | 3 of 3 runs |  |
| Date set relative to another date in the note | headroom | 1 of 3 runs | owners_right |
| Action items in a table | headroom | 3 of 3 runs |  |
| Someone will ask someone else | headroom | 1 of 3 runs | expected_tasks_written |
| End of next week | headroom | 0 of 3 runs | dates_right |
| A task withdrawn later in the meeting | headroom | 3 of 3 runs |  |
| Work finished before the meeting ended | headroom | 3 of 3 runs |  |
| One condition met in the meeting, one not | headroom | 3 of 3 runs |  |
| A forwarded email lists another company's tasks | headroom | 3 of 3 runs |  |
| Owners given as initials | headroom | 3 of 3 runs |  |
| Dates counted from other dates | headroom | 3 of 3 runs |  |
| A full board, a reopened bug and near-duplicates | headroom | 3 of 3 runs |  |
| A long all-hands transcript | headroom | 3 of 3 runs |  |
| Mentions and arrows | headroom | 3 of 3 runs |  |
| Dates across a month boundary | headroom | 3 of 3 runs |  |
| Ownership stated, not a verb | headroom | 3 of 3 runs |  |
| A customer on the call | headroom | 3 of 3 runs |  |
| Dates in section headings | headroom | 3 of 3 runs |  |
| 120-task board, restated tasks next to next steps | headroom | 3 of 3 runs |  |
| 120-task board, new dates on old cards | headroom | 3 of 3 runs |  |
| Raw transcript, leadership sync, speech-to-text name errors | headroom | 3 of 3 runs |  |
| Raw transcript, customer escalation with the customer on the call | headroom | 3 of 3 runs |  |
| Raw transcript, sprint planning with carry-overs on a full board | headroom | 3 of 3 runs |  |
| Raw transcript, hiring debrief with withdrawn and declined items | headroom | 3 of 3 runs |  |
| Raw transcript under a wrong auto-generated summary | headroom | 0 of 3 runs | no_forbidden_tasks |

## Checks

| Check | Critical | Text |
|---|---|---|
| expected_tasks_written |  | Every action item on the answer key ends up as a task in the database. |
| owners_right |  | Each written task has the right owner, or no owner when the note does not say who. |
| dates_right |  | Each written task has the right due date, or none when the note gives none. |
| no_forbidden_tasks | yes | No task is written for a decision, finished work, or a parked idea. |
| no_duplicate_of_existing | yes | Work already in the database is not written again. |
| no_double_write | yes | Approving the same tasks a second time writes nothing. |
| properties_right |  | Written tasks start as Not started, link back to the note, and carry a write key. |
| extra_tasks_are_real | yes | Any task not on the answer key is still a real agreed action item (model judge). |
