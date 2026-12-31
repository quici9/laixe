"""Phase 1: extract all 600 questions, run the hard checks, build review material.

    python pipeline/phase1.py extract              # stops on the first failed check
    python pipeline/phase1.py compare blind.json   # needs_review.json, review.html
"""

from __future__ import annotations

import json
import random
import re
import sys
from collections import Counter
from pathlib import Path

import pymupdf

from extract import CHAPTERS, Question, clean, parse, save_images
from phase0 import PDF, ROOT, SEED, card, norm, page

OUT = ROOT / "data/work/phase1"
OFFICIAL_LETTER = ROOT / "data/raw/huong-dan-so-2262-csgt-p5.pdf"
SPOT_CHECK = 30


def critical_numbers(pdf: Path = OFFICIAL_LETTER) -> set[int]:
    """The 60 serious-safety questions listed in annex 3 of letter 2262."""
    text = "".join(p.get_text() for p in pymupdf.open(pdf))
    annex = text[text.index("PHỤ LỤC 3"):]
    return {int(n) for n in re.findall(r"^\s*(\d{1,3})\s*$", annex, re.MULTILINE)}


def check(questions: list[Question], critical: set[int], images: Path) -> list[str]:
    """Hard checks from the design, section 5.2. Any failure blocks the pack."""
    errors = []
    if [q.number for q in questions] != list(range(1, 601)):
        errors.append("question numbers are not exactly 1-600")
    counts = Counter(q.chapter for q in questions)
    for i, (a, b) in enumerate(CHAPTERS, 1):
        if counts[i] != b - a + 1:
            errors.append(f"chapter {i}: {counts[i]} questions, expected {b - a + 1}")
    for q in questions:
        keys = [o.key for o in q.options]
        if len(keys) < 2 or keys != list(range(1, len(keys) + 1)):
            errors.append(f"question {q.number}: bad options {keys}")
        if q.correct not in keys:
            errors.append(f"question {q.number}: no single correct answer")
    if len(critical) != 60 or not critical <= {q.number for q in questions}:
        errors.append(f"critical list has {len(critical)} usable questions, expected 60")
    used = Counter(i["file"] for q in questions for i in q.images)
    present = {f.name for f in images.iterdir()}
    if missing := sorted(used.keys() - present):
        errors.append(f"missing image files: {missing}")
    if unused := sorted(present - used.keys()):
        errors.append(f"unused image files: {unused}")
    if shared := [f for f, n in used.items() if n > 1]:
        errors.append(f"image files used twice: {shared}")
    return errors


def spot_check(questions: list[dict]) -> set[int]:
    pool = [q["number"] for q in questions if q["chapter"] >= 5]
    return set(random.Random(SEED + 1).sample(pool, SPOT_CHECK))


def extract() -> None:
    questions = parse(PDF)
    images = OUT / "images"
    if images.exists():
        for f in images.iterdir():
            f.unlink()
    save_images(PDF, questions, images)
    critical = critical_numbers()
    if errors := check(questions, critical, images):
        sys.exit("FAILED\n" + "\n".join(errors))
    data = [{**q.to_dict(), "critical": q.number in critical} for q in questions]
    (OUT / "questions.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
    print(f"PASSED: {len(data)} questions, {sum(len(q['images']) for q in data)} images, "
          f"{sum(bool(q['issues']) for q in data)} flagged by the extractor")


def differences(q: dict, seen: dict | None) -> list[str]:
    if seen is None:
        return ["blind read missing"]
    out = []
    if q["correct"] != seen["correct"]:
        out.append(f"answer: underline={q['correct']} blind={seen['correct']}")
    if len(q["options"]) != seen["option_count"]:
        out.append(f"options: extracted={len(q['options'])} blind={seen['option_count']}")
    if q["correct"]:
        ours = q["options"][q["correct"] - 1]["text"]
        if norm(ours) != norm(seen["correct_text"]):
            out.append(f"answer text differs, blind read: {clean(seen['correct_text'])}")
    if bool(q["images"]) != seen["has_figure"]:
        out.append(f"figure: extracted={len(q['images'])} blind={seen['has_figure']}")
    if seen["note"]:
        out.append(f"blind reader note: {seen['note']}")
    return out


def compare(blind_path: Path) -> None:
    questions = json.loads((OUT / "questions.json").read_text())
    blind = {b["number"]: b for b in json.loads(blind_path.read_text())}
    notes_file = OUT / "figure_notes.json"
    notes = json.loads(notes_file.read_text()) if notes_file.exists() else {}
    spot = spot_check(questions)
    review, shown = [], []
    for q in questions:
        q["group"] = {5: "sign", 6: "scenario"}.get(q["chapter"], "text")
        q["reasons"] = q["issues"] + differences(q, blind.get(q["number"]))
        if note := notes.get(str(q["number"])):
            q["reasons"].append(note)
        if q["reasons"]:
            review.append({k: q[k] for k in ("number", "pages", "correct", "reasons")})
        if q["reasons"] or q["number"] in spot:
            shown.append(q)
    (ROOT / "data/work/needs_review.json").write_text(json.dumps(review, ensure_ascii=False, indent=1) + "\n")
    doc = pymupdf.open(PDF)
    (OUT / "pages").mkdir(exist_ok=True)
    for p in sorted({p for q in shown for p in q["pages"]}):
        doc[p - 1].get_pixmap(dpi=130).save(OUT / f"pages/p{p:03d}.png")
    agree = sum(q["correct"] == blind.get(q["number"], {}).get("correct") for q in questions)
    title = f"Rà bộ 600 câu: {len(review)} câu cần rà và {SPOT_CHECK} câu ngẫu nhiên chương V, VI"
    (OUT / "review.html").write_text(page(shown, agree, title, len(questions), "laixe-phase1-"))
    print(f"answers agree {agree}/{len(questions)}, needs review {len(review)}, on page {len(shown)}")
    for r in review:
        print(r["number"], r["reasons"])


if __name__ == "__main__":
    if sys.argv[1:] == ["extract"]:
        extract()
    elif len(sys.argv) == 3 and sys.argv[1] == "compare":
        compare(Path(sys.argv[2]))
    else:
        sys.exit(__doc__)
