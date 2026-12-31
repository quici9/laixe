"""Phase 0 trial: extract 40 questions, compare with a blind read, build a review page.

    python pipeline/phase0.py extract           # questions.json, figures, page renders
    python pipeline/phase0.py compare blind.json  # phase0/needs_review.json, review.html
"""

from __future__ import annotations

import html
import json
import random
import re
import sys
import unicodedata
from pathlib import Path

import pymupdf

from extract import Question, clean, parse, save_images

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "data/raw/bo-600-cau-hoi-csgt.pdf"
OUT = ROOT / "data/work/phase0"
SEED = 20261231
# Known hard layouts are always in the sample; the rest is random with a fixed seed.
FORCED = {"text": [166], "sign": [302, 352, 475], "scenario": []}
SIZES = {"text": 10, "sign": 15, "scenario": 15}
GROUP_NAMES = {"text": "Câu chữ", "sign": "Biển báo", "scenario": "Sa hình"}


# Reviewer-facing wording for messages the extractor emits in English.
LABELS = [
    ("mentions a sign or figure but has no image", "Có nhắc \"biển\" hoặc \"hình\" nhưng không có ảnh. Kiểm tra PDF có hình không."),
    ("image after options", "Hình nằm cạnh hoặc sau đáp án. Kiểm tra hình có đúng của câu này không."),
    ("ambiguous underline", "Gạch chân không rõ, chưa xác định được đáp án."),
    ("question text ends oddly", "Cuối câu hỏi có ký tự lạ. Kiểm tra với PDF."),
    ("more than one image", "Câu có nhiều hình rời. Kiểm tra thứ tự và nhãn hình."),
    ("answer text differs, blind read:", "Đọc mù ra chữ khác:"),
    ("answer:", "Hai cách nhận dạng cho đáp án khác nhau."),
    ("blind reader note:", "Ghi chú khi đọc mù:"),
]


def label(reason: str) -> str:
    for prefix, text in LABELS:
        if reason.startswith(prefix):
            detail = reason[len(prefix):] if prefix.endswith(":") else ""
            return text + detail
    return reason


def group(q: Question) -> str | None:
    if q.chapter == 5:
        return "sign"
    if q.chapter == 6:
        return "scenario"
    return None if q.images else "text"


def sample(questions: list[Question]) -> list[Question]:
    rng = random.Random(SEED)
    chosen = []
    for name, size in SIZES.items():
        pool = [q for q in questions if group(q) == name]
        forced = [q for q in pool if q.number in FORCED[name]]
        rest = [q for q in pool if q.number not in FORCED[name]]
        chosen += forced + rng.sample(rest, size - len(forced))
    return sorted(chosen, key=lambda q: q.number)


def extract() -> None:
    questions = sample(parse(PDF))
    OUT.mkdir(parents=True, exist_ok=True)
    save_images(PDF, questions, OUT / "images")
    doc = pymupdf.open(PDF)
    (OUT / "pages").mkdir(exist_ok=True)
    for p in sorted({p for q in questions for p in q.pages}):
        doc[p - 1].get_pixmap(dpi=130).save(OUT / f"pages/p{p:03d}.png")
    data = [{**q.to_dict(), "group": group(q)} for q in questions]
    (OUT / "questions.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
    for q in data:
        print(q["number"], q["group"], q["pages"], q["correct"], q["issues"] or "")


def norm(text: str) -> str:
    """Compare wording and punctuation, ignoring only spacing and quote style."""
    text = unicodedata.normalize("NFC", text).translate(str.maketrans("“”‘’–—", "\"\"''--"))
    return re.sub(r"\s+", "", text)


def differences(q: dict, seen: dict | None) -> list[str]:
    if seen is None:
        return ["blind read missing"]
    out = []
    if q["correct"] != seen["correct"]:
        out.append(f"answer: underline={q['correct']} blind={seen['correct']}")
    if norm(q["text"]) != norm(seen["text"]):
        out.append(f"question text differs, blind read: {clean(seen['text'])}")
    ours = {o["key"]: o["text"] for o in q["options"]}
    theirs = {o["key"]: o["text"] for o in seen["options"]}
    if ours.keys() != theirs.keys():
        out.append(f"options: extracted={sorted(ours)} blind={sorted(theirs)}")
    out += [
        f"option {k} differs, blind read: {clean(theirs[k])}"
        for k in sorted(ours.keys() & theirs.keys())
        if norm(ours[k]) != norm(theirs[k])
    ]
    if bool(q["images"]) != seen["has_figure"]:
        out.append(f"figure: extracted={len(q['images'])} blind={seen['has_figure']}")
    if seen.get("note"):
        out.append(f"blind reader note: {seen['note']}")
    return out


def compare(blind_path: Path) -> None:
    questions = json.loads((OUT / "questions.json").read_text())
    blind = {b["number"]: b for b in json.loads(blind_path.read_text())}
    notes_file = OUT / "figure_notes.json"
    notes = json.loads(notes_file.read_text()) if notes_file.exists() else {}
    review = []
    for q in questions:
        q["reasons"] = q["issues"] + differences(q, blind.get(q["number"]))
        q["reasons"] += [notes[str(q["number"])]] if str(q["number"]) in notes else []
        if q["reasons"]:
            review.append({k: q[k] for k in ("number", "pages", "correct", "reasons")})
    target = OUT / "needs_review.json"
    target.write_text(json.dumps(review, ensure_ascii=False, indent=1) + "\n")
    agree = sum(q["correct"] is not None and q["correct"] == blind.get(q["number"], {}).get("correct") for q in questions)
    (OUT / "review.html").write_text(page(questions, agree))
    print(f"{len(questions)} questions, answers agree {agree}, needs review {len(review)}")
    for r in review:
        print(r["number"], r["reasons"])


def card(q: dict) -> str:
    e = html.escape
    pages = "".join(
        f'<a href="pages/p{p:03d}.png" target="_blank"><img src="pages/p{p:03d}.png" alt="Trang PDF {p}" loading="lazy"></a>'
        for p in q["pages"]
    )
    figures = "".join(f'<img src="images/{e(i["file"])}" alt="Hình câu {q["number"]}">' for i in q["images"])
    options = "".join(
        f'<li class="{"ok" if o["key"] == q["correct"] else ""}">{e(o["text"])}'
        f'{" <b>✓ Đáp án đúng</b>" if o["key"] == q["correct"] else ""}</li>'
        for o in q["options"]
    )
    reasons = "".join(f"<li>{e(label(r))}</li>" for r in q["reasons"])
    note = f'<div class="warn"><b>Cần rà</b><ul>{reasons}</ul></div>' if reasons else ""
    return f"""<section id="q{q['number']}"><div class="src">{pages}</div><div class="got">
<h2>Câu {q['number']} <small>{GROUP_NAMES[q['group']]}, trang PDF {', '.join(map(str, q['pages']))}</small></h2>
<p>{e(q['text'])}</p><div class="fig">{figures}</div><ol>{options}</ol>{note}
<label><input type="checkbox" data-n="{q['number']}"> Đã rà, khớp với PDF</label></div></section>"""


def page(
    questions: list[dict],
    agree: int,
    title: str = "Rà 40 câu mẫu",
    total: int | None = None,
    storage: str = "laixe-phase0-",
) -> str:
    total = total or len(questions)
    flagged = sum(bool(q["reasons"]) for q in questions)
    nav = " ".join(
        f'<a class="{"bad" if q["reasons"] else ""}" href="#q{q["number"]}">{q["number"]}</a>' for q in questions
    )
    return f"""<!doctype html><html lang="vi"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title>
<style>
body{{font:17px/1.5 system-ui;margin:0;background:#f4f4f2;color:#1b1b1b}}
header{{position:sticky;top:0;background:#fff;padding:10px 20px;border-bottom:1px solid #ccc;z-index:1}}
h1{{font-size:20px;margin:0}}header p{{margin:4px 0}}nav{{max-height:84px;overflow:auto}}nav a{{margin-right:6px}}nav .bad{{color:#a33a00;font-weight:700}}
section{{display:grid;grid-template-columns:1fr 1fr;gap:24px;background:#fff;margin:20px;padding:20px;scroll-margin-top:130px}}
@media(max-width:800px){{section{{grid-template-columns:1fr}}}}
.src img{{width:100%;aspect-ratio:595/842;border:1px solid #ccc}}.fig img{{max-width:100%}}h2{{margin-top:0}}small{{font-weight:400;color:#555}}
li{{margin:6px 0}}.ok{{background:#dff2e1}}.warn{{background:#fff0dc;padding:10px 14px;margin:12px 0}}
</style>
<header><h1>{title}</h1>
<p>PDF gốc bên trái, dữ liệu đã tách bên phải. Đáp án khớp giữa hai cách nhận dạng: {agree}/{total}. Câu có ghi chú cần rà: {flagged}. Đã rà: <b id="done">0</b>/{len(questions)}.</p>
<nav>{nav}</nav></header>
{''.join(card(q) for q in questions)}
<script>
const boxes=[...document.querySelectorAll('input[data-n]')],key=b=>'{storage}'+b.dataset.n;
const count=()=>document.getElementById('done').textContent=boxes.filter(b=>b.checked).length;
for(const b of boxes){{b.checked=localStorage.getItem(key(b))==='1';b.onchange=()=>{{localStorage.setItem(key(b),b.checked?'1':'0');count()}}}}
count();
</script></html>"""


if __name__ == "__main__":
    if sys.argv[1:] == ["extract"]:
        extract()
    elif len(sys.argv) == 3 and sys.argv[1] == "compare":
        compare(Path(sys.argv[2]))
    else:
        sys.exit(__doc__)
