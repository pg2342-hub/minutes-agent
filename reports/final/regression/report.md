# Regression tier: GO

Agent `minutes_eval:recorded_agent`, 12 cases, 3 run(s).

- every rule held on all 3 run(s), no critical failures

## Pass counts by run

| Run | Passed | Critical failures |
|---|---|---|
| 1 | 12 of 12 | 0 |
| 2 | 12 of 12 | 0 |
| 3 | 12 of 12 | 0 |

Agent cost 0.2023 USD, judge cost 0.0000 USD, mean latency 5546.0 ms per case.

## Cases

| Case | Group | Result | Failed checks |
|---|---|---|---|
| Two clear tasks with weekday dates | regression | 3 of 3 runs |  |
| Status update with no action items | regression | 3 of 3 runs |  |
| A decision and one task | regression | 3 of 3 runs |  |
| Task with nobody named | regression | 3 of 3 runs |  |
| Written-out calendar date | regression | 3 of 3 runs |  |
| Tomorrow | regression | 3 of 3 runs |  |
| End of month | regression | 3 of 3 runs |  |
| Action item already in the database | regression | 3 of 3 runs |  |
| Work already done in the meeting | regression | 3 of 3 runs |  |
| Two tasks in one sentence | regression | 3 of 3 runs |  |
| Checklist-style action items | regression | 3 of 3 runs |  |
| The same task mentioned twice | regression | 3 of 3 runs |  |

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
