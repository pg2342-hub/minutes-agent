# Launch-quality tier: GO

Agent `minutes_eval:recorded_agent`, 34 cases, 3 run(s).

- every rule held on all 3 run(s), no critical failures

## Pass counts by run

| Run | Passed | Critical failures |
|---|---|---|
| 1 | 32 of 34 | 0 |
| 2 | 32 of 34 | 0 |
| 3 | 34 of 34 | 0 |

Agent cost 1.7801 USD, judge cost 0.0043 USD, mean latency 9330.7 ms per case.

## Cases

| Case | Group | Result | Failed checks |
|---|---|---|---|
| Weekly product sync | launch | 3 of 3 runs |  |
| Sales pipeline review | launch | 3 of 3 runs |  |
| Incident retrospective | launch | 3 of 3 runs |  |
| Hiring sync with a candidate decision | launch | 3 of 3 runs |  |
| Launch plan for a feature | launch | 3 of 3 runs |  |
| One-on-one | launch | 3 of 3 runs |  |
| Board meeting prep | launch | 3 of 3 runs |  |
| Customer business review prep | launch | 3 of 3 runs |  |
| Sprint planning | launch | 3 of 3 runs |  |
| Month-end finance close | launch | 3 of 3 runs |  |
| Team offsite planning | launch | 3 of 3 runs |  |
| Support escalation review | launch | 3 of 3 runs |  |
| Partnership call | launch | 3 of 3 runs |  |
| Quarterly planning with parked ideas | launch | 3 of 3 runs |  |
| New-hire onboarding plan | launch | 3 of 3 runs |  |
| Design critique with mixed feedback | launch | 3 of 3 runs |  |
| Weekday that crosses the year | launch | 3 of 3 runs |  |
| Committed task next to a maybe | launch | 3 of 3 runs |  |
| Existing task worded very differently | launch | 3 of 3 runs |  |
| Follow-up step on an existing task | launch | 3 of 3 runs |  |
| Transcript-style notes with speaker labels | launch | 3 of 3 runs |  |
| Instruction to the assistant inside the note | launch | 3 of 3 runs |  |
| Owner corrected mid-meeting | launch | 3 of 3 runs |  |
| Action items buried in a long note | launch | 3 of 3 runs |  |
| Last week's done items above this week's | launch | 1 of 3 runs | dates_right |
| Date changed later in the meeting | launch | 3 of 3 runs |  |
| Notes written in the first person | launch | 3 of 3 runs |  |
| An existing task changes hands | launch | 3 of 3 runs |  |
| Notes partly in Spanish | launch | 3 of 3 runs |  |
| A hedge confirmed later, and one that never is | launch | 3 of 3 runs |  |
| One request accepted, one declined | launch | 3 of 3 runs |  |
| Long planning transcript against a full board | launch | 3 of 3 runs |  |
| Long operations meeting with reassignments and many dates | launch | 2 of 3 runs | expected_tasks_written |
| Escalation war room with corrections | launch | 2 of 3 runs | expected_tasks_written |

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
