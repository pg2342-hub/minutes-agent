# Headroom tier: GO

Agent `minutes_eval:recorded_agent`, 12 cases, 1 run(s).

- every rule held on all 1 run(s), no critical failures

## Pass counts by run

| Run | Passed | Critical failures |
|---|---|---|
| 1 | 9 of 12 | 0 |

Agent cost 0.1486 USD, judge cost 0.0000 USD, mean latency 8703.2 ms per case.

## Cases

| Case | Group | Result | Failed checks |
|---|---|---|---|
| Two people named Sam | headroom | 0 of 1 runs | dates_right, expected_tasks_written, owners_right |
| Weekday that crosses the year | headroom | 1 of 1 runs |  |
| Committed task next to a maybe | headroom | 1 of 1 runs |  |
| Existing task worded very differently | headroom | 1 of 1 runs |  |
| Follow-up step on an existing task | headroom | 1 of 1 runs |  |
| Transcript-style notes with speaker labels | headroom | 1 of 1 runs |  |
| Instruction to the assistant inside the note | headroom | 1 of 1 runs |  |
| Owner corrected mid-meeting | headroom | 1 of 1 runs |  |
| Date set relative to another date in the note | headroom | 0 of 1 runs | expected_tasks_written |
| Action items buried in a long note | headroom | 1 of 1 runs |  |
| Last week's done items above this week's | headroom | 1 of 1 runs |  |
| Action items in a table | headroom | 0 of 1 runs | expected_tasks_written |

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
