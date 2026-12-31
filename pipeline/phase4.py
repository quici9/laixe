"""Phase 4: "law and consequences" cards. Written for the app; not official questions.

    python pipeline/phase4.py check    # check cards.json
    python pipeline/phase4.py seal     # record the cards a second reader has read
"""

from __future__ import annotations

import json
import re
import sys

from phase0 import ROOT
from phase3 import citation_problems, digest, is_cut

WORK = ROOT / "data/work/phase4"
CARDS = WORK / "cards.json"
SEALED = WORK / "sealed.json"
CATEGORIES = {"criminal", "fines", "points", "prevention"}
LIMITS = {"question": (10, 140), "answer": (20, 420), "caveat": (10, 260)}
KEYS = {"id", "category", "question", "answer", "citations"}


def problems(cards: list[dict]) -> list[str]:
    found, ids = [], set()
    for card in cards:
        name = card.get("id")
        if set(card) - {"caveat"} != KEYS or not re.fullmatch(r"[a-z0-9-]+", str(name)):
            found.append(f"{name}: needs exactly {sorted(KEYS)}, and optionally caveat")
            continue
        if name in ids:
            found.append(f"{name}: id used twice")
        ids.add(name)
        if card["category"] not in CATEGORIES:
            found.append(f"{name}: unknown category")
        for field, (low, high) in LIMITS.items():
            if field in card and not low <= len(card[field]) <= high:
                found.append(f"{name}: {field} has {len(card[field])} characters, allowed {low}-{high}")
        if not card["citations"]:
            found.append(f"{name}: needs a citation")
        found += [f"{name}: {text}" for c in card["citations"] for text in citation_problems(c)]
    return found


def shipped(cards: list[dict]) -> list[dict]:
    """The cards as the app shows them. A card changed after the second reading is not verified."""
    sealed = json.loads(SEALED.read_text()) if SEALED.exists() else {}
    out = []
    for card in cards:
        verified = sealed.get(card["id"]) == digest(card)
        quotes = [c | {"quote": c["quote"] + " …"} if is_cut(c) else c for c in card["citations"]]
        out.append(card | {"citations": quotes, "status": "verified" if verified else "needs_review"})
    return out


if __name__ == "__main__":
    items = json.loads(CARDS.read_text())
    if bad := problems(items):
        sys.exit("\n".join(bad))
    match sys.argv[1:]:
        case ["check"]:
            print(f"{len(items)} cards, 0 problems")
        case ["seal"]:
            SEALED.write_text(json.dumps({c["id"]: digest(c) for c in items}, indent=1) + "\n")
            print(f"sealed {len(items)} cards")
        case _:
            sys.exit(__doc__)
