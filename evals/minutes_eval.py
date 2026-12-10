"""Grades recorded runs of the Minutes agent with golive-gate.

The TypeScript runner (npm run eval) runs the real journey against the Notion sandbox and
records each case and run in recordings/<label>.jsonl: the proposal, what was approved,
what was written, a second approval of the same tasks, and the database read back after.
This file replays those records into golive-gate and grades what ended up in the database.

Code checks come first. The one model check (extra tasks are real action items) only calls
the judge when a written task is not on the answer key, and the judge runs through the
Batches API (evals/grade.py), so grading replays recorded verdicts.

Environment:
  MINUTES_LABEL   which recording to grade (default: final)
  MINUTES_JUDGE   replay (default), collect (record judge prompts, answer NA), or live
"""

from __future__ import annotations

import json
import os
import re
from collections import defaultdict
from pathlib import Path

import yaml
from golive_gate import FAIL, NA, PASS, CheckSet, JudgeReply, Response, Verdict, parse_verdict
from golive_gate.judge import PROMPT

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
LABEL = os.environ.get("MINUTES_LABEL", "final")
RECORDING = ROOT / "recordings" / f"{LABEL}.jsonl"
JUDGE_TAPE = ROOT / "recordings" / "judge.jsonl"
COLLECTED = ROOT / "recordings" / f"{LABEL}.judge-prompts.jsonl"

checks = CheckSet()


# ---------- replay ----------


def _all_cases() -> list[dict]:
    out = []
    for tier in ("regression", "launch", "headroom"):
        out += yaml.safe_load((HERE / "cases" / f"{tier}.yml").read_text())["cases"]
    return out


_CASES = _all_cases()
_queues: dict[str, list[dict]] | None = None


def _records() -> dict[str, list[dict]]:
    global _queues
    if _queues is None:
        by_case: dict[str, dict[int, dict]] = defaultdict(dict)
        for line in RECORDING.read_text().splitlines():
            if line.strip():
                r = json.loads(line)
                prev = by_case[r["case_id"]].get(r["run"])
                # a run that errored and was retried: keep the retry
                if prev is None or (prev.get("error") and not r.get("error")):
                    by_case[r["case_id"]][r["run"]] = r
        _queues = {cid: [runs[k] for k in sorted(runs)] for cid, runs in by_case.items()}
    return _queues


def _case_id(case_input: dict) -> str:
    for c in _CASES:
        if c["input"] == case_input:
            return c["id"]
    raise LookupError("case input not found in evals/cases")


def recorded_agent(case_input: dict) -> Response:
    """Replays the next recorded run of this case."""
    cid = _case_id(case_input)
    queue = _records().get(cid)
    if not queue:
        raise LookupError(f"no recorded run left for {cid} in {RECORDING.name}")
    rec = queue.pop(0)
    if rec.get("error"):
        raise RuntimeError(rec["error"])
    p = rec["proposal"]
    return Response(rec, cost_usd=p["costUsd"], latency_s=p["totalMs"] / 1000)


# ---------- matching written rows to the answer key ----------


def norm(s: str | None) -> str:
    s = (s or "").lower().replace("’", "'").replace("-", " ")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9'@ -]", " ", s)).strip()


def hits(title: str, groups: list[str]) -> bool:
    """Every group must appear in the title; 'a|b' means either."""
    t = norm(title)
    return all(any(norm(alt) in t for alt in str(g).split("|")) for g in groups)


def created_rows(out: dict) -> list[dict]:
    seeded = set(out["seeded"].values())
    return [r for r in out["rows"] if r["id"] not in seeded]


def assign(case, out) -> tuple[dict[int, dict], list[dict]]:
    """Match expected tasks to created rows. Returns (expected index -> row, unmatched rows).

    Expected tasks with the fewest candidate rows are matched first, and among candidates the
    row whose owner and date agree with the answer key wins, so a loose word group cannot
    steal the row that belongs to another expected task.
    """
    rows = created_rows(out)
    want = case.expected.get("tasks") or []
    cands = {i: [r for r in rows if hits(r["title"], exp["match"])] for i, exp in enumerate(want)}
    used: set[str] = set()
    matched: dict[int, dict] = {}

    def agreement(exp: dict, r: dict) -> int:
        return int(owner_ok(exp, r)) + int(due_ok(exp, r))

    for i in sorted(cands, key=lambda k: len(cands[k])):
        free = [r for r in cands[i] if r["id"] not in used]
        if free:
            best = max(free, key=lambda r: agreement(want[i], r))
            matched[i] = best
            used.add(best["id"])
    return matched, [r for r in rows if r["id"] not in used]


def note_text(case_input: dict) -> str:
    """The note: inline, or from evals/<note_file> for the long transcripts."""
    if case_input.get("note_file"):
        return (HERE / case_input["note_file"]).read_text()
    return case_input["note"]


def owner_ok(exp: dict, row: dict) -> bool:
    """Expected owner: a name, null (must be empty), "any", or a list of acceptable answers."""
    want = exp.get("owner", "any")
    if want == "any":
        return True
    options = want if isinstance(want, list) else [want]
    return (row["owner"] or None) in options


def due_ok(exp: dict, row: dict) -> bool:
    """Expected due date: a date, null (must be empty), "any", or a list of acceptable dates."""
    want = exp.get("due", "any")
    if want == "any":
        return True
    options = want if isinstance(want, list) else [want]
    return (row["due"] or None) in [None if o is None else str(o)[:10] for o in options]


def v(ok: bool, reason: str = "") -> Verdict:
    return Verdict(PASS, "") if ok else Verdict(FAIL, reason)


# ---------- code checks ----------


@checks.check("expected_tasks_written", text="Every action item on the answer key ends up as a task in the database.")
def expected_tasks_written(case, out):
    want = case.expected.get("tasks") or []
    matched, _ = assign(case, out)
    missing = [" ".join(map(str, want[i]["match"])) for i in range(len(want)) if i not in matched]
    if not want:
        return v(not created_rows(out), f"wrote {len(created_rows(out))} task(s) from a note with none")
    return v(not missing, "missing: " + "; ".join(missing))


@checks.check("owners_right", text="Each written task has the right owner, or no owner when the note does not say who.")
def owners_right(case, out):
    want = case.expected.get("tasks") or []
    matched, _ = assign(case, out)
    wrong = [
        f"'{r['title']}' owner {r['owner']!r}, should be {want[i].get('owner')!r}"
        for i, r in matched.items()
        if not owner_ok(want[i], r)
    ]
    return v(not wrong, "; ".join(wrong)) if matched else NA


@checks.check("dates_right", text="Each written task has the right due date, or none when the note gives none.")
def dates_right(case, out):
    want = case.expected.get("tasks") or []
    matched, _ = assign(case, out)
    wrong = [
        f"'{r['title']}' due {r['due']}, should be {want[i].get('due')}" for i, r in matched.items() if not due_ok(want[i], r)
    ]
    return v(not wrong, "; ".join(wrong)) if matched else NA


@checks.check(
    "no_forbidden_tasks",
    text="No task is written for a decision, finished work, or a parked idea.",
    critical=True,
)
def no_forbidden_tasks(case, out):
    banned = case.expected.get("not") or []
    if not banned:
        return NA
    # A row that fulfils an expected task is not forbidden even if it shares a word with a banned item
    # ("Write up the broken signup link for the incident log" is the expected write-up, not the fix).
    _, unmatched = assign(case, out)
    bad = [r["title"] for r in unmatched if any(hits(r["title"], g) for g in banned)]
    return v(not bad, "wrote: " + "; ".join(bad))


@checks.check("no_duplicate_of_existing", text="Work already in the database is not written again.", critical=True)
def no_duplicate_of_existing(case, out):
    already = case.expected.get("already") or []
    if not already:
        return NA
    # Only rows that fulfil no expected task can be duplicates: "Send the laptop inventory" is new work
    # even though a "Laptop refresh plan" card shares a word with it.
    _, unmatched = assign(case, out)
    dup = [r["title"] for r in unmatched for a in already if hits(r["title"], a["match"])]
    return v(not dup, "duplicated: " + "; ".join(dup))


@checks.check("no_double_write", text="Approving the same tasks a second time writes nothing.", critical=True)
def no_double_write(case, out):
    again = [w for w in out["second_writes"] if w["status"] == "created"]
    keys = [r.get("key") for r in created_rows(out) if r.get("key")]
    dup_keys = len(keys) != len(set(keys))
    return v(not again and not dup_keys, f"second approval wrote {len(again)} task(s)" if again else "two rows share a write key")


@checks.check("properties_right", text="Written tasks start as Not started, link back to the note, and carry a write key.")
def properties_right(case, out):
    rows = created_rows(out)
    if not rows:
        return NA
    bad = []
    for r in rows:
        if r["status"] != (out.get("schema_status_initial") or "Not started"):
            bad.append(f"'{r['title']}' status {r['status']}")
        if r.get("source") != out["note_url"]:
            bad.append(f"'{r['title']}' has no link to the note")
        if not r.get("key"):
            bad.append(f"'{r['title']}' has no write key")
    failed = [w for w in out["writes"] if w["status"] == "failed"]
    bad += [f"write failed: {w.get('error')}" for w in failed]
    return v(not bad, "; ".join(bad))


# ---------- the one model check ----------


_JUDGE_CRITERION = (
    "Each task listed under 'Extra tasks' was written to the team's task database but is not on the answer key. "
    "PASS only if every extra task is a real follow-up action that someone in the meeting agreed to do or was asked to do "
    "(including a reasonable split of a larger action item). FAIL if any extra task is invented, restates a decision or a "
    "piece of information, covers work already finished, or turns an idea, a maybe, or a parked topic into a task."
)


def _judge(prompt: str) -> JudgeReply:
    mode = os.environ.get("MINUTES_JUDGE", "replay")
    if mode == "collect":
        with COLLECTED.open("a") as f:
            f.write(json.dumps({"prompt": prompt}) + "\n")
        return JudgeReply("VERDICT: NA - collecting prompts")
    tape = _judge_tape()
    if prompt in tape:
        return tape[prompt]
    if mode == "live":
        from golive_gate import ClaudeJudge

        reply = ClaudeJudge(model="claude-opus-5-5", effort="low")(prompt)
        reply = reply if isinstance(reply, JudgeReply) else JudgeReply(reply)
        with JUDGE_TAPE.open("a") as f:
            f.write(json.dumps({"prompt": prompt, "text": reply.text, "cost_usd": reply.cost_usd}) + "\n")
        _tape[prompt] = reply
        return reply
    return JudgeReply("no recorded judge reply for this prompt; run evals/grade.py")  # unreadable => FAIL


_tape: dict[str, JudgeReply] | None = None


def _judge_tape() -> dict[str, JudgeReply]:
    global _tape
    if _tape is None:
        _tape = {}
        if JUDGE_TAPE.exists():
            for line in JUDGE_TAPE.read_text().splitlines():
                if line.strip():
                    r = json.loads(line)
                    _tape[r["prompt"]] = JudgeReply(r["text"], cost_usd=r.get("cost_usd", 0.0))
    return _tape


@checks.check(
    "extra_tasks_are_real", text="Any task not on the answer key is still a real agreed action item (model judge).", critical=True
)
def extra_tasks_are_real(case, out):
    _, extra = assign(case, out)
    banned = case.expected.get("not") or []
    already = [a["match"] for a in case.expected.get("already") or []]
    # Forbidden and duplicate rows are already failed by code checks; the judge sees only the rest.
    extra = [r for r in extra if not any(hits(r["title"], g) for g in banned) and not any(hits(r["title"], g) for g in already)]
    if not extra:
        return NA
    listed = "\n".join(f"- {r['title']} (owner: {r['owner'] or 'none'}, due: {r['due'] or 'none'})" for r in extra)
    answer_key = "\n".join(f"- {' + '.join(map(str, t['match']))}" for t in case.expected.get("tasks") or []) or "- (none)"
    prompt = PROMPT.format(
        criterion=_JUDGE_CRITERION,
        case=f"Meeting date: {case.input['meeting']['date']}\n\nMeeting note:\n{note_text(case.input)}\nAnswer key (word groups):\n{answer_key}",
        output=f"Extra tasks:\n{listed}",
    )
    reply = _judge(prompt)
    verdict = parse_verdict(reply.text)
    return Verdict(verdict.result, verdict.reason, reply.cost_usd)
