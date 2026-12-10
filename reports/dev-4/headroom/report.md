# Headroom tier: GO

Agent `minutes_eval:recorded_agent`, 18 cases, 1 run(s).

- every rule held on all 1 run(s), no critical failures

## Pass counts by run

| Run | Passed | Critical failures |
|---|---|---|
| 1 | 16 of 18 | 0 |

Agent cost 0.3221 USD, judge cost 0.0000 USD, mean latency 11193.0 ms per case.

## Cases

| Case | Group | Result | Failed checks |
|---|---|---|---|
| Two people named Sam | headroom | 1 of 1 runs |  |
| Date set relative to another date in the note | headroom | 0 of 1 runs | owners_right |
| Action items in a table | headroom | 1 of 1 runs |  |
| Someone will ask someone else | headroom | 1 of 1 runs |  |
| End of next week | headroom | 0 of 1 runs | dates_right |
| A task withdrawn later in the meeting | headroom | 1 of 1 runs |  |
| Work finished before the meeting ended | headroom | 1 of 1 runs |  |
| One condition met in the meeting, one not | headroom | 1 of 1 runs |  |
| A forwarded email lists another company's tasks | headroom | 1 of 1 runs |  |
| Owners given as initials | headroom | 1 of 1 runs |  |
| Dates counted from other dates | headroom | 1 of 1 runs |  |
| A full board, a reopened bug and near-duplicates | headroom | 1 of 1 runs |  |
| A long all-hands transcript | headroom | 1 of 1 runs |  |
| Mentions and arrows | headroom | 1 of 1 runs |  |
| Dates across a month boundary | headroom | 1 of 1 runs |  |
| Ownership stated, not a verb | headroom | 1 of 1 runs |  |
| A customer on the call | headroom | 1 of 1 runs |  |
| Dates in section headings | headroom | 1 of 1 runs |  |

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
