"""Grade one recording on all three tiers and write the summary the results page reads.

  python evals/grade.py --label final

1. Collect pass: golive runs every tier with the judge in collect mode, so we learn which
   judge prompts this recording needs (the judge is only asked about tasks that are not on
   the answer key).
2. Judge pass: prompts not already on the judge tape go to Claude Opus 5.5 through the
   Batches API (half price, nothing here is interactive). Replies are appended to
   recordings/judge.jsonl.
3. Grade pass: golive runs every tier again, replaying the judge tape. Reports land in
   reports/<label>/<tier>/, and reports/<label>/summary.json holds the headline numbers.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import subprocess
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
TIERS = ("regression", "launch", "headroom")
JUDGE_MODEL = "claude-opus-5-5"
PRICE_IN, PRICE_OUT = 4.00, 20.00  # $/M tokens; batch requests bill at half


def golive(tier: str, label: str, out: Path, judge_mode: str, runs: int | None = None) -> int:
    env = {**os.environ, "MINUTES_LABEL": label, "MINUTES_JUDGE": judge_mode, "PYTHONPATH": str(HERE)}
    cmd = [sys.executable, "-m", "golive_gate.cli", "run", str(HERE / f"golive.{tier}.yml"), "--out", str(out)] + (
        ["--runs", str(runs)] if runs else []
    )
    return subprocess.run(cmd, check=False, env=env, cwd=HERE, capture_output=judge_mode == "collect").returncode


def judge_with_batch(prompts: list[str]) -> float:
    import anthropic
    from anthropic.types.message_create_params import MessageCreateParamsNonStreaming
    from anthropic.types.messages.batch_create_params import Request

    client = anthropic.Anthropic()
    batch = client.messages.batches.create(
        requests=[
            Request(
                custom_id=f"j{i}",
                params=MessageCreateParamsNonStreaming(
                    model=JUDGE_MODEL,
                    max_tokens=2000,
                    output_config={"effort": "low"},
                    messages=[{"role": "user", "content": p}],
                ),
            )
            for i, p in enumerate(prompts)
        ]
    )
    print(f"judge batch {batch.id}: {len(prompts)} prompt(s)")
    while True:
        batch = client.messages.batches.retrieve(batch.id)
        if batch.processing_status == "ended":
            break
        time.sleep(20)
    cost = 0.0
    tape = ROOT / "recordings" / "judge.jsonl"
    with tape.open("a") as f:
        for r in client.messages.batches.results(batch.id):
            prompt = prompts[int(r.custom_id[1:])]
            if r.result.type != "succeeded":
                print(f"  judge request {r.custom_id} {r.result.type}; it will grade as a fail until re-run")
                continue
            msg = r.result.message
            text = "".join(b.text for b in msg.content if b.type == "text")
            c = (msg.usage.input_tokens * PRICE_IN + msg.usage.output_tokens * PRICE_OUT) / 1e6 / 2
            cost += c
            f.write(json.dumps({"prompt": prompt, "text": text, "cost_usd": round(c, 6)}) + "\n")
    return cost


def pct(xs: list[float], p: float) -> float:
    xs = sorted(xs)
    if not xs:
        return 0.0
    k = (len(xs) - 1) * p
    lo, hi = math.floor(k), math.ceil(k)
    return xs[lo] + (xs[hi] - xs[lo]) * (k - lo)


def summarize(label: str, out_root: Path) -> dict:
    recs = [json.loads(line) for line in (ROOT / "recordings" / f"{label}.jsonl").read_text().splitlines() if line.strip()]
    ok = {(r["case_id"], r["run"]): r for r in recs if not r.get("error")}
    totals = [r["proposal"]["totalMs"] for r in ok.values()]
    model_ms = [r["proposal"]["modelMs"] for r in ok.values()]
    costs = [r["proposal"]["costUsd"] for r in ok.values()]
    tiers = {}
    failures = Counter()
    examples: dict[str, list] = defaultdict(list)
    for tier in TIERS:
        res = json.loads((out_root / tier / "results.json").read_text())
        tiers[tier] = {
            "decision": res["decision"],
            "by_run": res["summary"]["by_run"],
            "cases": len(res["cases"]),
            "judge_cost_usd": res["summary"]["total_judge_cost_usd"],
        }
        for case in res["cases"]:
            for cr in case["runs"]:
                if cr["error"]:
                    failures[(tier, "crashed")] += 1
                for check, verdict in cr["verdicts"].items():
                    if verdict["result"] == "fail":
                        failures[(tier, check)] += 1
                        if len(examples[f"{tier}:{check}"]) < 6:
                            examples[f"{tier}:{check}"].append(
                                {"case": case["id"], "run": cr["run"], "reason": verdict["reason"]}
                            )
    return {
        "tiers": tiers,
        "label": label,
        "runs_recorded": len(ok),
        "errors": [r for r in recs if r.get("error")],
        "latency_ms": {"p50": round(pct(totals, 0.5)), "p95": round(pct(totals, 0.95)), "model_p50": round(pct(model_ms, 0.5))},
        "cost_per_run_usd": round(math.fsum(costs) / max(len(costs), 1), 5),
        "agent_cost_total_usd": round(math.fsum(costs), 4),
        "failures": [{"tier": t, "check": c, "count": n} for (t, c), n in failures.most_common()],
        "failure_examples": examples,
        "decisions": {t: tiers[t]["decision"] for t in TIERS},
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--label", default="final")
    ap.add_argument("--runs", type=int, default=None, help="override runs (dev recordings have 1)")
    args = ap.parse_args()
    out_root = ROOT / "reports" / args.label
    collected = ROOT / "recordings" / f"{args.label}.judge-prompts.jsonl"
    collected.unlink(missing_ok=True)

    for tier in TIERS:
        golive(tier, args.label, out_root / "collect" / tier, "collect", args.runs)
    prompts = (
        list(dict.fromkeys(json.loads(x)["prompt"] for x in collected.read_text().splitlines() if x.strip()))
        if collected.exists()
        else []
    )
    tape = ROOT / "recordings" / "judge.jsonl"
    have = {json.loads(x)["prompt"] for x in tape.read_text().splitlines() if x.strip()} if tape.exists() else set()
    todo = [p for p in prompts if p not in have]
    judge_cost = judge_with_batch(todo) if todo else 0.0
    print(f"judge: {len(prompts)} prompt(s), {len(todo)} new, ${judge_cost:.4f}")
    collected.unlink(missing_ok=True)

    for tier in TIERS:
        code = golive(tier, args.label, out_root / tier, "replay", args.runs)
        print(f"{tier}: exit {code}")
    summary = summarize(args.label, out_root)
    summary["judge_cost_new_usd"] = round(judge_cost, 4)
    (out_root / "summary.json").write_text(json.dumps(summary, indent=2, default=str) + "\n")
    print(json.dumps({k: summary[k] for k in ("latency_ms", "cost_per_run_usd", "decisions")}, indent=2))


if __name__ == "__main__":
    main()
