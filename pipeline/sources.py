"""Turn the downloaded legal PDFs into plain text, one paragraph per line, split by article.

    python pipeline/sources.py extract <folder with the PDFs listed in data/sources/index.json>

Footnotes, footnote marks, page numbers and gazette headers are dropped, so a quote can be
compared with the wording of the law itself.
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
import unicodedata
from functools import cache
from pathlib import Path

import pymupdf

from phase0 import ROOT

SOURCES = ROOT / "data/sources"
INDEX = SOURCES / "index.json"

NOISE_RE = re.compile(r"^(CÔNG BÁO/Số .*|Ký bởi: .*|Cơ quan: .*|Ngày ký: .*|\(Xem tiếp .*|\(Tiếp theo .*)$")
# QCVN annex sections look like "B.7"; road markings are "Vạch 1.1:" inside annex G.
HEADING_RE = re.compile(
    r"^(Điều \d+[a-z]?)\.|^([A-FHK]\.\d+[a-z]?)\.? (?!\d)|^(Phụ lục [A-Z]) [A-ZĐÝ]{1,}\b"
    r"|^(?:G[\d.]+.*?)?(?:[a-zđ]\. )?(Vạch \d\.\d+[a-z]?): "
)
START_RE = re.compile(
    r"^(\d+(\.\d+)*\.? |[a-zđ]\d?\) |[a-zđ]\. |- |\+ |Điều \d|Chương |CHƯƠNG |PHẦN |PHỤ LỤC |Phụ lục |[A-HK]\.\d+|G\d|Hình )"
)


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFC", text)
    text = text.replace("“", '"').replace("”", '"').replace("’", "'").replace("–", "-")
    return re.sub(r"\s+", " ", text).strip()


def lines_of(page: pymupdf.Page, footnote_below: float) -> list[str]:
    rows: list[tuple[float, float, str]] = []
    for block in page.get_text("dict")["blocks"]:
        for line in block.get("lines", []):
            spans = [s for s in line["spans"] if s["text"].strip()]
            if not spans or max(s["size"] for s in spans) < footnote_below:
                continue
            # Small digits inside a body line are footnote marks, except the exponent in cm³.
            text = ""
            for s in line["spans"]:
                small = s["size"] < footnote_below and s["text"].strip().isdigit()
                if small and s["text"].strip() in "23" and re.search(r"\bc?m\s*$", text):
                    text = text.rstrip() + {"2": "²", "3": "³"}[s["text"].strip()]
                elif not small:
                    text += s["text"]
            top, height = line["bbox"][1], page.rect.height
            if text.strip().isdigit() and not height * 0.075 < top < height * 0.92:
                continue  # page number; digits elsewhere belong to tables and must stay
            rows.append((top, line["bbox"][0], normalize(text)))
    return [t for _, _, t in rows if t and not NOISE_RE.match(t)]


def paragraphs(lines: list[str]) -> list[str]:
    out: list[str] = []
    for line in lines:
        if out and not START_RE.match(line) and not re.search(r"[.;:]$", out[-1]):
            out[-1] = f"{out[-1]} {line}"
        else:
            out.append(line)
    return out


def extract(folder: Path) -> None:
    for doc_id, doc in json.loads(INDEX.read_text()).items():
        lines: list[str] = []
        for part in doc["files"]:
            data = (folder / part["name"]).read_bytes()
            if (digest := hashlib.sha256(data).hexdigest()) != part["sha256"]:
                sys.exit(f"{part['name']}: checksum {digest} does not match index.json")
            with pymupdf.open(stream=data, filetype="pdf") as pdf:
                for page in pdf:
                    lines += lines_of(page, doc["footnoteBelow"])
        body = paragraphs(lines)
        if start := doc.get("startAt"):
            body = body[max(i for i, p in enumerate(body) if p.startswith(start)):]
        (SOURCES / f"{doc_id}.txt").write_text("\n".join(body) + "\n")
        print(doc_id, len(body), "paragraphs,", len(sections(doc_id)), "sections")


@cache
def sections(doc_id: str) -> dict[str, str]:
    """Article (or annex section) label -> its normalized text, heading included."""
    found: dict[str, list[str]] = {}
    current = ""
    for line in (SOURCES / f"{doc_id}.txt").read_text().splitlines():
        if m := HEADING_RE.match(line):
            current = next(g for g in m.groups() if g)
        found.setdefault(current, []).append(line)
    return {k: normalize(" ".join(v)) for k, v in found.items() if k}


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] != "extract":
        sys.exit(__doc__)
    extract(Path(sys.argv[2]))
