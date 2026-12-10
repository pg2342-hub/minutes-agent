"""Generate evals/boards/big120.yml: 120 invented tasks for the Fernhill team, used as the
background of a full task board in the scale cases. Deterministic (fixed seed)."""

import random
from pathlib import Path

import yaml

random.seed(20260310)
OWNERS = {
    "Priya Shah": ["Spec for {x}", "Prioritize {x} requests", "Write {x} release notes", "User interviews on {x}"],
    "Marcus Lee": ["Capacity plan for {x}", "Code review guidelines for {x}", "Incident drill: {x}", "Load test {x}"],
    "Dana Ortiz": ["Icons for {x}", "Usability study: {x}", "Design QA for {x}", "Style guide section: {x}"],
    "Sam Park": ["Pipeline review: {x}", "Pricing proposal for {x}", "Demo script for {x}", "Discount request: {x}"],
    "Sam Rivera": ["Macro: {x} questions", "Ticket tagging for {x}", "Support FAQ: {x}", "Escalation path for {x}"],
    "Jordan Blake": ["Blog post on {x}", "Social posts for {x}", "Landing page for {x}", "Webinar on {x}"],
    "Elena Ruiz": ["Budget line for {x}", "Invoice audit: {x}", "Forecast update for {x}", "Vendor contract: {x}"],
    "Wei Chen": ["Refactor {x} module", "Fix flaky test in {x}", "Metrics for {x}", "Migrate {x} to new schema"],
    "Tomás Alvarez": ["Health check: {x}", "Renewal prep for {x}", "Training session on {x}", "Adoption report for {x}"],
    "Aisha Bello": ["Policy update: {x}", "Equipment order for {x}", "Onboarding docs for {x}", "Vendor review: {x}"],
}
TOPICS = [
    "recurring appointments",
    "waitlists",
    "patient intake forms",
    "SMS templates",
    "multi-location",
    "insurance fields",
    "calendar sharing",
    "provider availability",
    "no-show tracking",
    "reporting",
    "billing exports",
    "API webhooks",
    "mobile app",
    "admin roles",
    "audit logs",
    "reminder timing",
]
STATUS = ["Not started"] * 6 + ["In progress"] * 3 + ["Done"] * 3
DUES = [None] * 5 + [f"2026-0{m}-{d:02d}" for m in (2, 3, 4) for d in (6, 13, 20, 27)]

tasks, seen = [], set()
while len(tasks) < 120:
    owner = random.choice(list(OWNERS))
    title = random.choice(OWNERS[owner]).format(x=random.choice(TOPICS))
    if title in seen:
        continue
    seen.add(title)
    tasks.append(
        {"ref": f"b{len(tasks) + 1}", "title": title, "owner": owner, "due": random.choice(DUES), "status": random.choice(STATUS)}
    )

out = Path(__file__).resolve().parent.parent / "evals" / "boards" / "big120.yml"
out.write_text(
    "# 120 invented tasks: the background of a full board for the scale cases (scripts/make_board.py).\n"
    + yaml.safe_dump({"tasks": tasks}, sort_keys=False, allow_unicode=True, width=200)
)
print(out, len(tasks))
