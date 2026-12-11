"""Build the results page (docs/index.html) from a graded recording.

    python scripts/build_page.py [--label final]

Reads reports/<label>/ (golive results per tier and summary.json), recordings/<label>.jsonl
(what was proposed, written and read back from Notion), evals/cases/*.yml, and
docs/findings.json (the failure findings, written by hand from these results). Every number
on the page comes from those files.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import subprocess
import sys
from html import escape
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parent.parent
# Set when the hosted app is live, so the page never links to something that is down.
APP_URL = os.environ.get("MINUTES_APP_URL", "")
APP_LINK = f'<a class="pill" href="{APP_URL}">Try the app</a> ' if APP_URL else ""

TIERS = [
    ("regression", "Regression", "Plain notes. Must pass on every run, one miss allowed for model randomness."),
    ("launch", "Launch quality", "Whole meetings: the release bar for the full journey."),
    ("headroom", "Headroom", "Deliberately hard cases, to find what to fix next. Never blocks a release."),
]
GATE_TEXT = {
    "regression": "11 of 12 on every run, no critical failure",
    "launch": "32 of 34 on every run, no critical failure",
    "headroom": "report only",
}
CHECK_TEXT = {
    "expected_tasks_written": "Missed an action item",
    "owners_right": "Wrong owner",
    "dates_right": "Wrong due date",
    "no_forbidden_tasks": "Wrote a decision or parked idea",
    "no_duplicate_of_existing": "Duplicated a task already on the board",
    "no_double_write": "Second approval wrote again",
    "properties_right": "Wrong database properties",
    "extra_tasks_are_real": "Wrote a task nobody agreed to",
}


def load(label: str):
    os.environ["MINUTES_LABEL"] = label
    sys.path.insert(0, str(ROOT / "evals"))
    import minutes_eval as me  # noqa: PLC0415

    results = {t: json.loads((ROOT / "reports" / label / t / "results.json").read_text()) for t, _, _ in TIERS}
    summary = json.loads((ROOT / "reports" / label / "summary.json").read_text())
    recs = {}
    for line in (ROOT / "recordings" / f"{label}.jsonl").read_text().splitlines():
        if line.strip():
            r = json.loads(line)
            if not r.get("error"):
                recs[(r["case_id"], r["run"])] = r
    cases = {c["id"]: c for c in me._CASES}
    findings = json.loads((ROOT / "docs" / "findings.json").read_text())
    return me, results, summary, recs, cases, findings


def outcomes(me, cases, recs, tier: str, runs: int):
    """Where every expected action item ended up, over every run of every case in the tier."""
    n = {"right": 0, "wrong_field": 0, "missed": 0}
    extra = dup = 0
    for cid, c in cases.items():
        if c["group"] != tier:
            continue
        case = SimpleNamespace(id=cid, input=c["input"], expected=c["expected"])
        for run in range(1, runs + 1):
            out = recs.get((cid, run))
            want = c["expected"].get("tasks") or []
            if out is None:
                n["missed"] += len(want)
                continue
            matched, unmatched = me.assign(case, out)
            for i, exp in enumerate(want):
                r = matched.get(i)
                if r is None:
                    n["missed"] += 1
                    continue
                n["right" if me.owner_ok(exp, r) and me.due_ok(exp, r) else "wrong_field"] += 1
            already = [a["match"] for a in c["expected"].get("already") or []]
            for r in unmatched:
                if any(me.hits(r["title"], g) for g in already):
                    dup += 1
                else:
                    extra += 1
    return n, extra, dup


def strip_cells(res, tier):
    cells = []
    for c in res["cases"]:
        runs = c["runs"]
        passed_all = all(r["passed"] for r in runs)
        crit_ids = {ch["id"] for ch in res["checks"] if ch["critical"]}
        critical = any(r["error"] or (set(r["failed_checks"]) & crit_ids) for r in runs)
        cls = "pass" if passed_all else ("crit" if critical else "fail")
        word = "passed on every run" if passed_all else ("had a critical failure" if critical else "failed on at least one run")
        cells.append(
            f'<a class="cell {cls}" href="#case-{c["id"]}" data-case="{c["id"]}" '
            f'aria-label="{escape(TIER_NAME[tier])} case {c["id"]} {word}" title="{c["id"]}: {escape(c["title"])}"></a>'
        )
    return "".join(cells)


TIER_NAME = {t: name for t, name, _ in TIERS}


def verdict_rows(results):
    rows = []
    for tier, name, desc in TIERS:
        res = results[tier]
        by_run = res["summary"]["by_run"]
        total = by_run[0]["total"]
        all_runs = sum(all(r["passed"] for r in c["runs"]) for c in res["cases"])
        per_run = ", ".join(str(r["passed"]) for r in by_run)
        crit = sum(r["critical"] for r in by_run)
        if tier == "headroom":
            badge = '<span class="gate report">REPORT</span>'
        elif res["decision"] == "go":
            badge = '<span class="gate go">GO</span>'
        else:
            badge = '<span class="gate nogo">NO-GO</span>'
        n = len(res["cases"])
        rows.append(
            f'<div class="vrow"><div class="vwho"><b>{name}</b><span>{escape(desc)}</span>'
            f'<span class="mono gate-rule">Gate: {GATE_TEXT[tier]}</span></div>'
            f'<div class="strip" style="--n:{n}" role="group" aria-label="{name}: every case">{strip_cells(res, tier)}</div>'
            f'<div class="vscore"><b>{all_runs}</b><span>of {total} passed all {len(by_run)} runs<br>per run: {per_run}'
            f"{'<br>' + str(crit) + ' critical' if crit else ''}</span></div>{badge}</div>"
        )
    return "\n".join(rows)


def outcome_chart(me, cases, recs, runs):
    """Signature visual: one bar per tier, every expected action item over every run, to scale."""
    W, bar_h, gap, left = 640, 26, 46, 0
    rows, legends = [], []
    y = 8
    for tier, name, _ in TIERS:
        n, extra, dup = outcomes(me, cases, recs, tier, runs)
        total = sum(n.values())
        x = left
        segs = [
            ("right", "var(--green)", "Written right"),
            ("wrong_field", "url(#hatch)", "Written, owner or date wrong"),
            ("missed", "var(--paper)", "Missed"),
        ]
        rows.append(f'<text x="0" y="{y + 2}" class="lbl">{name}: {total} action items over {runs} runs</text>')
        for key, fill, _ in segs:
            w = W * n[key] / total if total else 0
            if w > 0:
                stroke = ' stroke="var(--ink)" stroke-width="1.2"' if key == "missed" else ""
                rows.append(
                    f'<rect x="{x:.1f}" y="{y + 8}" width="{max(w - 1, 0.8):.1f}" height="{bar_h}" rx="3" fill="{fill}"{stroke}><title>{n[key]} {key.replace("_", " ")}</title></rect>'
                )
                if w > 34:
                    color = "var(--paper)" if key == "right" else "var(--ink)"
                    rows.append(f'<text x="{x + 8:.1f}" y="{y + 8 + bar_h / 2 + 4}" class="num" fill="{color}">{n[key]}</text>')
            x += w
        rows.append(f'<text x="{W}" y="{y + 2}" class="lbl" text-anchor="end">{extra} extra · {dup} duplicates</text>')
        y += bar_h + gap
    for key, fill, text in [
        ("right", "var(--green)", "Written right"),
        ("wrong_field", "url(#hatch)", "Written, owner or date wrong"),
        ("missed", "var(--paper)", "Missed (not written)"),
    ]:
        legends.append(
            f'<span><svg width="14" height="14" aria-hidden="true"><rect x=".6" y=".6" width="12.8" height="12.8" rx="3" fill="{fill}" stroke="var(--ink)" stroke-width="{1.2 if key == "missed" else 0}"/></svg>{text}</span>'
        )
    h = y - gap + bar_h + 12
    svg = (
        f'<svg viewBox="0 0 {W} {h}" class="outcomes" role="img" aria-label="Where every expected action item ended up, per tier">'
        '<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
        '<rect width="6" height="6" fill="var(--green-wash)"/><line x1="0" y1="0" x2="0" y2="6" stroke="var(--green)" stroke-width="2.2"/></pattern></defs>'
        + "".join(rows)
        + "</svg>"
    )
    return svg + f'<div class="olegend">{"".join(legends)}</div>'


def case_table(me, results, cases, recs, runs):
    out = []
    for tier, name, _ in TIERS:
        for c in results[tier]["cases"]:
            spec = cases[c["id"]]
            marks = "".join(
                '<i class="m ok" title="passed">✓</i>' if r["passed"] else '<i class="m bad" title="failed">✗</i>'
                for r in c["runs"]
            )
            first_fail = next((r for r in c["runs"] if not r["passed"]), None)
            if first_fail:
                why = "; ".join(
                    f"{CHECK_TEXT.get(k, k)}: {v['reason']}" for k, v in first_fail["verdicts"].items() if v["result"] == "fail"
                ) or (first_fail["error"] or "")
                result = f'<td class="v bad">{marks}<div class="why">Run {first_fail["run"]}: {escape(why)}</div></td>'
            else:
                result = f'<td class="v ok">{marks}</td>'
            n_exp = len(spec["expected"].get("tasks") or [])
            n_exist = len(spec["input"].get("existing") or []) + (120 if spec["input"].get("board") == "big120" else 0)
            words = len(me.note_text(spec["input"]).split())
            out.append(
                f'<tr id="case-{c["id"]}" data-tier="{tier}"><td class="n">{c["id"]}</td>'
                f'<td class="tx">{escape(c["title"])}<div class="ch">{n_exp} action item{"s" if n_exp != 1 else ""}'
                f"{f', {n_exist} tasks already on the board' if n_exist else ''}{f', {words:,}-word transcript' if words > 1500 else ''}</div></td><td>{name}</td>{result}</tr>"
            )
    return "\n".join(out)


def example(me, cid, cases, recs):
    """The note, and the rows Minutes wrote, as read back from the Notion database after the run."""
    c, r = cases[cid], recs[(cid, 1)]
    seeded = set(r["seeded"].values())
    rows = [x for x in r["rows"] if x["id"] not in seeded]
    tr = "".join(
        f'<tr><td>{escape(x["title"])}</td><td>{escape(x["owner"] or "none")}</td><td class="n">{x["due"] or "none"}</td><td>{escape(x["status"] or "")}</td></tr>'
        for x in rows
    )
    tracked = "".join(f"<li>{escape(a['existingTitle'])}</li>" for a in r["proposal"]["alreadyTracked"])
    skipped = "".join(
        f"<li><span class='tag'>{escape(n['kind'])}</span> {escape(n['quote'])}</li>" for n in r["proposal"]["notTasks"]
    )
    p = r["proposal"]
    return f"""<details class="ex"><summary><b>{escape(c["input"]["meeting"]["title"])}</b> <span class="muted">({cid}, run 1: {len(rows)} written, {p["totalMs"] / 1000:.1f} s, ${p["costUsd"]:.3f})</span></summary>
<div class="ex-grid"><div><h4>The note</h4><pre class="notebox">{escape(me.note_text(c["input"]).strip())}</pre></div>
<div><h4>Rows in the Notion database afterwards</h4><div class="scroll"><table class="t"><thead><tr><th>Task</th><th>Owner</th><th>Due</th><th>Status</th></tr></thead><tbody>{tr or '<tr><td colspan="4">Nothing written</td></tr>'}</tbody></table></div>
{f"<h4>Already on the board, not added again</h4><ul>{tracked}</ul>" if tracked else ""}
{f"<h4>Skipped as not tasks</h4><ul class='skips'>{skipped}</ul>" if skipped else ""}</div></div></details>"""


def pct(xs, p):
    xs = sorted(xs)
    k = (len(xs) - 1) * p
    lo, hi = math.floor(k), math.ceil(k)
    return xs[lo] + (xs[hi] - xs[lo]) * (k - lo)


def compare_section(label: str, compare: str, findings: dict) -> str:
    """Before and after: the same 71 cases, v1 (compare) against v2 (label), per tier and per changed case."""

    def load_runs(lab):
        out, tiers = {}, {}
        for t, _name, _ in TIERS:
            r = json.loads((ROOT / "reports" / lab / t / "results.json").read_text())
            for c in r["cases"]:
                out[c["id"]] = [x["passed"] for x in c["runs"]]
            tiers[t] = {
                "all": sum(all(x["passed"] for x in c["runs"]) for c in r["cases"]),
                "n": len(r["cases"]),
                "crit": sum(x["critical"] for x in r["summary"]["by_run"]),
                "per": [x["passed"] for x in r["summary"]["by_run"]],
            }
        s = json.loads((ROOT / "reports" / lab / "summary.json").read_text())
        return out, tiers, s

    a, ta, sa = load_runs(compare)
    b, tb, sb = load_runs(label)
    rows = "".join(
        f"<tr><td>{name}</td><td class='n'>{ta[t]['all']} of {ta[t]['n']}</td><td class='n'>{tb[t]['all']} of {tb[t]['n']}</td>"
        f"<td class='n'>{ta[t]['crit']} &rarr; {tb[t]['crit']}</td></tr>"
        for t, name, _ in TIERS
    )
    rows += (
        f"<tr><td>Note to review list, p50</td><td class='n'>{sa['latency_ms']['p50'] / 1000:.1f} s</td><td class='n'>{sb['latency_ms']['p50'] / 1000:.1f} s</td><td></td></tr>"
        f"<tr><td>Model cost per note</td><td class='n'>${sa['cost_per_run_usd']:.3f}</td><td class='n'>${sb['cost_per_run_usd']:.3f}</td><td></td></tr>"
    )
    marks = lambda xs: "".join("<i class='m ok'>&#10003;</i>" if x else "<i class='m bad'>&#10007;</i>" for x in xs)  # noqa: E731
    changes = "".join(
        f"<li><b class='n'>{c['case']}</b> <span class='flip'>{marks(a[c['case']])} &rarr; {marks(b[c['case']])}</span><p>{escape(c['what'])}</p><p class='muted'><b>Change:</b> {escape(c['fix'])}</p></li>"
        for c in findings.get("changes", [])
    )
    flipped_down = [k for k in a if all(a[k]) and not all(b[k])]
    down = "".join(
        f"<li><b class='n'>{k}</b> <span class='flip'>{marks(a[k])} &rarr; {marks(b[k])}</span><p>Passed every v1 run, failed in v2. See the first finding below.</p></li>"
        for k in flipped_down
    )
    return f"""<h2 id="v2">Before and after the fixes</h2>
  <p class="point">The first final run (v1) found four failures worth fixing. Each fix went in, and all 71 cases ran 3 more times (v2). The fixes were written from those failures, so the gain on those cases is expected; the real test is what else moved.</p>
  <div class="scroll"><table class="t cmp"><thead><tr><th></th><th>v1, all 3 runs</th><th>v2, all 3 runs</th><th>Critical, v1 &rarr; v2</th></tr></thead><tbody>{rows}</tbody></table></div>
  <h3 class="h3s">Fixed</h3><ul class="flips">{changes}</ul>
  {f'<h3 class="h3s">Broke</h3><ul class="flips">{down}</ul>' if down else ""}
"""


def build(label: str, compare: str | None = None) -> str:
    me, results, summary, recs, cases, findings = load(label)
    runs = results["regression"]["runs"]
    n_cases = sum(len(results[t]["cases"]) for t, _, _ in TIERS)
    lat = summary["latency_ms"]
    cost = summary["cost_per_run_usd"]
    model_ms = [r["proposal"]["modelMs"] for r in recs.values()]
    by_tier_cost = {
        t: math.fsum(r["proposal"]["costUsd"] for (cid, _), r in recs.items() if cases[cid]["group"] == t)
        / max(1, sum(1 for (cid, _) in recs if cases[cid]["group"] == t))
        for t, _, _ in TIERS
    }
    judge_cost = math.fsum(results[t]["summary"]["total_judge_cost_usd"] for t, _, _ in TIERS)
    agent_total = math.fsum(r["proposal"]["costUsd"] for r in recs.values())

    find_html = "".join(
        f'<div class="finding"><h3>{escape(f["title"])}</h3><p>{escape(f["what"])}</p>'
        f'<p class="fix"><b>{escape(f["change_label"])}</b> {escape(f["change"])}</p></div>'
        for f in findings["findings"]
    )
    css = (ROOT / "scripts" / "page_base.css").read_text() + (ROOT / "scripts" / "page.css").read_text()
    seg = "".join(
        f'<button type="button" role="radio" aria-checked="false" data-t="{t}">{name}&nbsp; <span>{len(results[t]["cases"])}</span></button>'
        for t, name, _ in TIERS
    )
    commit = subprocess.run(
        ["git", "rev-parse", "--short", "HEAD"], capture_output=True, text=True, cwd=ROOT, check=False
    ).stdout.strip()

    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Minutes eval results</title>
<meta name="description" content="A meeting-notes-to-tasks agent on the Notion API, graded on {n_cases} cases over {runs} runs: regression and launch tiers GO, p50 {lat["p50"] / 1000:.1f} s and ${cost:.3f} per note.">
<style>{css}</style></head><body><main>

<div class="head">
<h1>Minutes</h1>
<p class="lead">Minutes reads a meeting note in Notion and drafts the follow-up tasks for a team's task database, each with an owner, a due date and a link back to the note. A person checks the list before anything is written. This page grades the whole journey, from the note to the rows in the database, on {n_cases} meetings in a seeded test workspace.</p>
<p class="cta">{APP_LINK}<a href="https://github.com/pg2342-hub/minutes-agent">Code on GitHub</a></p>
</div>

<section class="verdict" aria-labelledby="verdict-h">
  <div class="vhead"><h2 id="verdict-h">{n_cases} meetings, three tiers, {runs} runs each</h2><p>Model: <b>Claude Opus 5.5</b> for the agent and the judge</p></div>
  {verdict_rows(results)}
  <div class="stats">
    <div><b>{lat["p50"] / 1000:.1f} s</b><span>p50 from note to review list<br>p95 {lat["p95"] / 1000:.1f} s</span></div>
    <div><b>{pct(model_ms, 0.5) / 1000:.1f} s</b><span>p50 model call alone<br>the rest is Notion reads</span></div>
    <div><b>${cost:.3f}</b><span>average model cost per note<br>long notes ${by_tier_cost["headroom"]:.3f}</span></div>
    <div><b>{summary["runs_recorded"]}</b><span>recorded runs<br>${agent_total:.2f} agent + ${judge_cost:.2f} judge</span></div>
  </div>
  <div class="legend"><span><i class="pass"></i>Passed on all {runs} runs</span><span><i class="fail"></i>Failed on at least one run</span><span><i class="crit"></i>Critical failure</span><span>Each square is one meeting. Select one to read it.</span></div>
</section>

<div class="layout">
<div class="content">
  <h2 id="why">What a pass means</h2>
  <p class="point">Each case is a real run: Minutes reads the note and a fresh task database through the Notion API, Claude drafts the list, code checks it, the review step approves what it shows checked, and the tasks are written. Then the same tasks are approved a second time, and the database is read back. A case passes only if <b>every</b> action item on the answer key is in the database with the right owner and date, nothing else was written, nothing on the board was added twice, and the second approval wrote nothing.</p>
  <p class="note">Code checks run first. The one model check, a Claude judge reading any written task that is not on the answer key, only runs when such a task exists, and it runs through the Batches API at half price.</p>

  {compare_section(label, compare, findings) if compare else ""}

  <h2 id="outcomes">Where every action item ended up</h2>
  {outcome_chart(me, cases, recs, runs)}

  <h2 id="findings">What failed, and what it suggests</h2>
  {find_html}

  <h2 id="examples">What it wrote</h2>
  <p class="note">Notes from the eval, and the rows Minutes left in the Notion database, read back through the API after the run.</p>
  {"".join(example(me, cid, cases, recs) for cid in findings["examples"])}

  <h2 id="cases">Every case</h2>
  <div class="seg" role="radiogroup" aria-label="Filter by tier"><button type="button" role="radio" aria-checked="true" data-t="all">All&nbsp; <span>{n_cases}</span></button>{seg}</div>
  <div class="scroll"><table class="t" id="cases"><thead><tr><th>#</th><th>Meeting</th><th>Tier</th><th>Runs</th></tr></thead><tbody>
{case_table(me, results, cases, recs, runs)}
  </tbody></table></div>
</div>

<aside class="side" aria-label="About this build">
  <nav aria-label="On this page"><a href="#why">What a pass means</a>{'<a href="#v2">Before and after the fixes</a>' if compare else ""}<a href="#outcomes">Where action items ended up</a><a href="#findings">Findings</a><a href="#examples">What it wrote</a><a href="#cases">Every case</a></nav>
  <div><h3>Data</h3><p>Every meeting note, person and task is invented for this eval, about a made-up 40-person software company. The notes were written into a Notion test workspace and read back through the public Notion API. Nothing here is real company data.</p></div>
  <div><h3>How it is built</h3><p>TypeScript and Node, the official Notion SDK, Claude Opus 5.5 with structured output, Postgres run logs, a React review screen. Graded with <a href="https://pypi.org/project/golive-gate/">golive-gate</a>.</p></div>
  <div><h3>Run it yourself</h3><p>Needs a Notion connection token, a sandbox page and an Anthropic key.</p><pre>npm run eval -- --label final --runs 3
python evals/grade.py --label final</pre></div>
  <div><a class="pill" href="https://github.com/pg2342-hub/minutes-agent">Code on GitHub</a></div>
  <p class="mono small muted">Recording "{escape(label)}", built from commit {escape(commit)}.</p>
</aside>
</div>
</main>
<script>
const seg=[...document.querySelectorAll('.seg button')];
seg.forEach(b=>b.addEventListener('click',()=>{{
 seg.forEach(x=>x.setAttribute('aria-checked',String(x===b)));
 const t=b.dataset.t;document.querySelectorAll('#cases tbody tr').forEach(r=>r.hidden=!(t==='all'||r.dataset.tier===t));
}}));
document.querySelectorAll('.cell').forEach(c=>c.addEventListener('click',()=>{{
 seg.forEach(x=>x.setAttribute('aria-checked',String(x.dataset.t==='all')));
 document.querySelectorAll('#cases tbody tr').forEach(r=>r.hidden=false);
 document.querySelectorAll('#cases tr.lit').forEach(r=>r.classList.remove('lit'));
 const row=document.getElementById('case-'+c.dataset.case); row&&row.classList.add('lit');
}}));
</script></body></html>
"""


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--label", default="final")
    ap.add_argument("--compare", default=None, help="an earlier label to show before and after against")
    args = ap.parse_args()
    page = build(args.label, args.compare)
    (ROOT / "docs" / "index.html").write_text(page, encoding="utf-8")
    subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "demo_chrome.py"), str(ROOT / "docs" / "index.html"), "--repo", "minutes-agent"],
        check=True,
    )
    print("wrote docs/index.html")
