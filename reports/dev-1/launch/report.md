# Launch-quality tier: GO

Agent `minutes_eval:recorded_agent`, 16 cases, 1 run(s).

- every rule held on all 1 run(s), no critical failures

## Pass counts by run

| Run | Passed | Critical failures |
|---|---|---|
| 1 | 16 of 16 | 0 |

Agent cost 0.2656 USD, judge cost 0.0000 USD, mean latency 10549.5 ms per case.

## Cases

| Case | Group | Result | Failed checks |
|---|---|---|---|
| Weekly product sync | launch | 1 of 1 runs |  |
| Sales pipeline review | launch | 1 of 1 runs |  |
| Incident retrospective | launch | 1 of 1 runs |  |
| Hiring sync with a candidate decision | launch | 1 of 1 runs |  |
| Launch plan for a feature | launch | 1 of 1 runs |  |
| One-on-one | launch | 1 of 1 runs |  |
| Board meeting prep | launch | 1 of 1 runs |  |
| Customer business review prep | launch | 1 of 1 runs |  |
| Sprint planning | launch | 1 of 1 runs |  |
| Month-end finance close | launch | 1 of 1 runs |  |
| Team offsite planning | launch | 1 of 1 runs |  |
| Support escalation review | launch | 1 of 1 runs |  |
| Partnership call | launch | 1 of 1 runs |  |
| Quarterly planning with parked ideas | launch | 1 of 1 runs |  |
| New-hire onboarding plan | launch | 1 of 1 runs |  |
| Design critique with mixed feedback | launch | 1 of 1 runs |  |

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
