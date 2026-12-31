"""Build the app's question pack from the reviewed Phase 1 data.

    python pipeline/build_pack.py
"""

from __future__ import annotations

import json
import re
import shutil
import sys

from phase0 import ROOT
from phase1 import OUT
from sources import INDEX

PACK_ID = "csgt-2025"
PACK = ROOT / "data/packs" / PACK_ID
EXPLANATIONS = ROOT / "data/work/phase3/explanations.json"
GROUPS = ROOT / "data/work/phase3/groups.json"
EXAMS = ROOT / "data/config/exams.json"
TOPICS = ["signs", "priority", "safety", "maneuvers", "technique", "general"]  # study order

# Options that point at each other, or at numbered signs, must keep their printed order.
KEEP_ORDER_RE = re.compile(
    r"\bý\b|\bcả (hai|ba|bốn|\d)\b|\btất cả\b|\bkhông (biển|vạch|xe|hướng) nào\b"
    r"|\b(biển|vạch|hướng|hình)( số)? \d|\bvị trí [A-D]\b|\((A|B|C|D|E|G)\)|nêu trên",
    re.IGNORECASE,
)


def can_shuffle(options: list[dict]) -> bool:
    return not any(KEEP_ORDER_RE.search(o["text"]) for o in options)


def build() -> dict:
    questions = json.loads((OUT / "questions.json").read_text())
    labels = json.loads((ROOT / "data/work/topics.json").read_text())
    law = json.loads((ROOT / "data/work/law_review.json").read_text())
    notes = {i["number"]: i for i in law["items"] if i["status"] in {"conflict", "incomplete"}}
    if {int(n) for n in labels} != {q["number"] for q in questions}:
        sys.exit("topics.json does not cover every question")
    items = []
    for q in questions:
        topic = labels[str(q["number"])]["topic"]
        topics = ["safety"] + [t for t in [topic] if t != "safety"] if q["critical"] else [topic]
        item = {
            "id": f"{PACK_ID}:{q['number']}",
            "number": q["number"],
            "chapter": q["chapter"],
            "text": q["text"],
            "images": [i["file"] for i in q["images"]],
            "options": [{"key": o["key"], "text": o["text"]} for o in q["options"]],
            "correct": q["correct"],
            "critical": q["critical"],
            "topics": topics,
            "examOnly": labels[str(q["number"])]["examOnly"],
            "shuffle": can_shuffle(q["options"]),
            "sourcePage": q["pages"][0],
        }
        if note := notes.get(q["number"]):
            item["lawNote"] = {k: note[k] for k in ("status", "provision", "note")}
        items.append(item)
    documents = {k: {"title": d["title"], "version": d["version"]} for k, d in json.loads(INDEX.read_text()).items()}
    pack = {"id": PACK_ID, "title": "Bộ 600 câu của Cục CSGT (2025)", "topicOrder": TOPICS, "documents": documents}
    pack |= {"groups": add_study_notes(items), "exams": json.loads(EXAMS.read_text()), "cards": cards()}
    return pack | {"questions": items}


def add_study_notes(items: list[dict]) -> list[dict]:
    """Attach explanations and confusion groups, if they have been written; return the groups."""
    from phase3 import digest, is_cut, seals

    notes = {n["number"]: n for n in json.loads(EXPLANATIONS.read_text())} if EXPLANATIONS.exists() else {}
    groups = json.loads(GROUPS.read_text()) if GROUPS.exists() else []
    group_of = {m["number"]: g["id"] for g in groups for m in g["members"]}
    for item in items:
        if note := notes.get(item["number"]):
            item["explanation"] = {k: v for k, v in note.items() if k not in {"number", "issue"}} | {
                "citations": [c | {"quote": c["quote"] + " …"} if is_cut(c) else c for c in note["citations"]]
            }
        if group := group_of.get(item["number"]):
            item["confusionGroup"] = group
    sealed = seals()["groups"]
    return [
        g | {"status": "verified" if sealed.get(g["id"]) == digest(g) else "needs_review",
             "members": [{"questionId": f"{PACK_ID}:{m['number']}", "label": m["label"]} for m in g["members"]]}
        for g in groups
    ]


def cards() -> list[dict]:
    from phase4 import CARDS, shipped

    return shipped(json.loads(CARDS.read_text())) if CARDS.exists() else []


def main() -> None:
    pack = build()
    if PACK.exists():
        shutil.rmtree(PACK)
    PACK.mkdir(parents=True)
    shutil.copytree(OUT / "images", PACK / "images")
    (PACK / "pack.json").write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(len(pack["questions"]), "questions,", sum(q["shuffle"] for q in pack["questions"]), "shuffled")


if __name__ == "__main__":
    main()
