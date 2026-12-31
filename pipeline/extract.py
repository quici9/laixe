"""Extract questions from the official PDF using text coordinates and underlines.

The parser never guesses an answer. A question whose underline evidence is not
unambiguous gets ``correct = None`` and an entry in ``issues``.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import asdict, dataclass, field
from pathlib import Path

import pymupdf

QUESTION_RE = re.compile(r"^\s*Câu\s+(\d{1,3})\s*[.:]?\s*")
OPTION_RE = re.compile(r"^\s*(\d)\s*[.)]\s*")
COLUMN_RE = re.compile(r"\s{4,}(?=\d\s*[.)]\s)")  # options laid out side by side
CAPTION_RE = re.compile(r"^\s*\d(\s+\d)*\s*$")  # bare sign numbers printed under figures
STEM_END_RE = re.compile(r"[?:.]$")
SUPERSCRIPTS = str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹")
CHAPTER_RE = re.compile(r"^\s*CHƯƠNG\s+[IVX]+\b")
IMAGE_HINT_RE = re.compile(r"\b(biển|hình|sa hình)\b", re.IGNORECASE)
HEADER_Y = 53.0  # printed page numbers sit above this line
CHAPTERS = [(1, 180), (181, 205), (206, 263), (264, 300), (301, 485), (486, 600)]
FULL, NONE = 0.8, 0.1  # underline coverage thresholds


@dataclass
class Option:
    key: int
    text: str = ""
    chars: int = 0
    underlined: int = 0

    @property
    def coverage(self) -> float:
        return self.underlined / self.chars if self.chars else 0.0


@dataclass
class Question:
    number: int
    text: str = ""
    options: list[Option] = field(default_factory=list)
    images: list[dict] = field(default_factory=list)
    pages: list[int] = field(default_factory=list)
    correct: int | None = None
    issues: list[str] = field(default_factory=list)

    @property
    def chapter(self) -> int:
        return next(i for i, (a, b) in enumerate(CHAPTERS, 1) if a <= self.number <= b)

    def to_dict(self) -> dict:
        d = asdict(self)
        d["chapter"] = self.chapter
        for raw, opt in zip(d["options"], self.options):
            raw["coverage"] = round(opt.coverage, 3)
        return d


# A stray space inside a word in the source PDF (question 3).
BROKEN_WORDS = {"đường b ộ": "đường bộ"}


def clean(text: str) -> str:
    text = re.sub(r"\s+", " ", unicodedata.normalize("NFC", text)).strip()
    for broken, whole in BROKEN_WORDS.items():
        text = text.replace(broken, whole)
    return text


def underlines(page: pymupdf.Page) -> list[pymupdf.Rect]:
    """Thin horizontal marks, whether drawn as filled rectangles or strokes."""
    out = []
    for d in page.get_drawings():
        r = d["rect"]
        if r.width > 3 and r.height < 2:
            out.append(pymupdf.Rect(r))
    return out


def split_columns(row: dict) -> list[dict]:
    """Split a visual line holding several options into one segment per option."""
    cuts = [0] + [m.end() for m in COLUMN_RE.finditer(row["text"])] + [len(row["text"])]
    if len(cuts) == 2 or not OPTION_RE.match(row["text"]):
        return [row]
    return [
        {**row, "chars": row["chars"][a:b], "text": row["text"][a:b]}
        for a, b in zip(cuts, cuts[1:])
    ]


def page_lines(page: pymupdf.Page) -> list[dict]:
    """Visual lines: spans sharing a baseline are joined left to right."""
    rows: list[dict] = []
    marks = underlines(page)
    for block in page.get_text("rawdict")["blocks"]:
        for line in block.get("lines", []):
            size = max((s["size"] for s in line["spans"]), default=0)
            chars = [
                (
                    c["c"].translate(SUPERSCRIPTS) if s["size"] < 0.75 * size else c["c"],
                    c["bbox"],
                    bool(s["flags"] & 16),
                )
                for s in line["spans"]
                for c in s["chars"]
            ]
            if not chars or not "".join(c[0] for c in chars).strip():
                continue
            y0, y1 = line["bbox"][1], line["bbox"][3]
            if y1 <= HEADER_Y:
                continue
            for row in rows:
                if abs(row["y1"] - y1) < 4:
                    row["chars"] += chars
                    break
            else:
                rows.append({"y0": y0, "y1": y1, "chars": chars})
    for row in rows:
        row["chars"].sort(key=lambda c: c[1][0])
        row["text"] = "".join(c[0] for c in row["chars"])
    rows = [part for row in rows for part in split_columns(row)]
    for row in rows:
        height = row["y1"] - row["y0"]
        near = [m for m in marks if row["y0"] + 0.6 * height < m.y0 < row["y1"] + 1.5]
        visible = [c for c in row["chars"] if c[0].strip()]
        row["bold"] = sum(c[2] for c in visible) > len(visible) / 2
        row["n"] = len(visible)
        row["u"] = sum(
            any(m.x0 - 1 <= (c[1][0] + c[1][2]) / 2 <= m.x1 + 1 for m in near)
            for c in visible
        )
    return sorted(rows, key=lambda r: r["y0"])


def parse(pdf: Path) -> list[Question]:
    doc = pymupdf.open(pdf)
    questions: list[Question] = []
    current: Question | None = None
    in_options = False
    for index, page in enumerate(doc):
        pno = index + 1
        events = [("line", r["y0"], r) for r in page_lines(page)]
        events += [
            ("image", i["bbox"][1], i["bbox"])
            for i in page.get_image_info()
            if i["bbox"][2] - i["bbox"][0] > 8 and i["bbox"][3] - i["bbox"][1] > 8
        ]
        for kind, _, item in sorted(events, key=lambda e: e[1]):
            if kind == "line":
                text = item["text"]
                match = QUESTION_RE.match(text)
                if match and item["bold"]:
                    current = Question(int(match[1]), pages=[pno])
                    questions.append(current)
                    in_options = False
                    text = text[match.end():]
                elif CHAPTER_RE.match(text):
                    current = None
                if current is None:
                    continue
                if pno not in current.pages:
                    current.pages.append(pno)
                opt = OPTION_RE.match(text)
                key = int(opt[1]) if opt else 0
                used = {o.key for o in current.options}
                # Columns arrive as 1,3,2,4, so a key may run one ahead of the count.
                if key and key not in used and key <= len(used) + 2 and not (match and item["bold"]):
                    in_options = True
                    current.options.append(Option(key))
                    text = text[opt.end():]
                elif in_options and item["bold"]:
                    current.issues.append(f"bold text after options on page {pno}: {clean(text)}")
                if in_options:
                    target = current.options[-1]
                    target.text = clean(f"{target.text} {text}")
                    target.chars += item["n"]
                    target.underlined += item["u"]
                elif CAPTION_RE.match(text) and any(i["page"] == pno for i in current.images):
                    merge_figure(current, pno, item)
                else:
                    current.text = clean(f"{current.text} {text}")
            elif current is not None:
                if pno not in current.pages:
                    current.pages.append(pno)
                if in_options:
                    current.issues.append(f"image after options on page {pno}")
                current.images.append({"page": pno, "bbox": [round(v, 1) for v in item]})
    for q in questions:
        resolve(q)
    return questions


def merge_figure(q: Question, page: int, caption: dict) -> None:
    """Join separate pictures and the numbers printed below them into one figure."""
    parts = [i for i in q.images if i["page"] == page]
    box = pymupdf.Rect(parts[0]["bbox"])
    for part in parts[1:]:
        box |= pymupdf.Rect(part["bbox"])
    for char, bbox, _ in caption["chars"]:
        if char.strip():
            box |= pymupdf.Rect(bbox)
    q.images = [i for i in q.images if i["page"] != page]
    q.images.append({"page": page, "bbox": [round(v, 1) for v in box]})


def resolve(q: Question) -> None:
    q.options.sort(key=lambda o: o.key)
    if [o.key for o in q.options] != list(range(1, len(q.options) + 1)):
        q.issues.append(f"option keys not contiguous: {[o.key for o in q.options]}")
    full = [o.key for o in q.options if o.coverage >= FULL]
    partial = [o.key for o in q.options if NONE < o.coverage < FULL]
    if len(q.options) < 2:
        q.issues.append("fewer than two options")
    if any(not o.text for o in q.options) or not q.text:
        q.issues.append("empty text")
    if not STEM_END_RE.search(q.text):
        q.issues.append(f"question text ends oddly: {q.text[-20:]}")
    if len(q.images) > 1:
        q.issues.append("more than one image")
    if len(full) == 1 and not partial:
        q.correct = full[0]
    else:
        q.issues.append(f"ambiguous underline: full={full} partial={partial}")
    if not q.images and (q.chapter >= 5 or IMAGE_HINT_RE.search(q.text)):
        q.issues.append("mentions a sign or figure but has no image")


def native_image(doc: pymupdf.Document, page: pymupdf.Page, bbox: pymupdf.Rect) -> tuple[bytes, str] | None:
    """Return the embedded image file, or None when only a page render is faithful."""
    hits = [
        i for i in page.get_image_info(xrefs=True)
        if i["xref"] and max(abs(a - b) for a, b in zip(i["bbox"], bbox)) < 0.2
    ]
    if len(hits) != 1:
        return None
    a, b, c, d, _, _ = hits[0]["transform"]
    if hits[0]["has-mask"] or a <= 0 or d <= 0 or abs(b) > 0.01 or abs(c) > 0.01:
        return None
    inner = pymupdf.Rect(bbox) + (2, 2, -2, -2)
    if page.get_text("text", clip=inner).strip():
        return None
    if any(inner.intersects(m["rect"]) for m in page.get_drawings()):
        return None
    others = [i for i in page.get_image_info() if inner.intersects(i["bbox"])]
    if len(others) != 1:
        return None
    data = doc.extract_image(hits[0]["xref"])
    # Browsers show CMYK JPEGs inconsistently, so those are rendered instead.
    if data["ext"] not in {"png", "jpeg", "jpg"} or data["colorspace"] not in {1, 3}:
        return None
    return data["image"], data["ext"].replace("jpeg", "jpg")


def save_images(pdf: Path, questions: list[Question], out: Path, dpi: int = 150) -> None:
    out.mkdir(parents=True, exist_ok=True)
    doc = pymupdf.open(pdf)
    for q in questions:
        for i, image in enumerate(q.images, 1):
            page, bbox = doc[image["page"] - 1], pymupdf.Rect(image["bbox"])
            native = native_image(doc, page, bbox)
            data, ext = native or (page.get_pixmap(clip=bbox, dpi=dpi).tobytes("png"), "png")
            image["file"] = f"q{q.number:03d}-{i}.{ext}"
            image["native"] = native is not None
            (out / image["file"]).write_bytes(data)
