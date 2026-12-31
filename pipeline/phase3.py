"""Phase 3: explanations. The official answer is fixed; every quote must exist in its article.

    python pipeline/phase3.py batches <folder>    # author input, and stripped input for blind solving
    python pipeline/phase3.py check <draft.json>...
    python pipeline/phase3.py blind <solved.json>...
    python pipeline/phase3.py groups              # check groups.json
    python pipeline/phase3.py merge               # drafts + reviews -> explanations.json
    python pipeline/phase3.py seal                # record the texts a second reader has read
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path

from phase0 import ROOT
from phase1 import OUT
from sources import INDEX, normalize, sections

WORK = ROOT / "data/work/phase3"
BATCH = 33
LIMITS = {"why": 420, "trap": 260, "realDriving": 200}
QUOTE = (15, 420)
# Options are shuffled in the app, so their numbers mean nothing to the reader.
OPTION_REF_RE = re.compile(
    r"\b(đáp án|phương án|lựa chọn|ý)( số)? \(?(\d|[a-d]\b|thứ (\d|nhất|hai|ba|tư)|đầu tiên|cuối cùng)", re.IGNORECASE
)
NEGATION_RE = re.compile(r"\b(không|chưa|cấm|trừ|chỉ|không được)\s+$", re.IGNORECASE)
CLAUSE_END_RE = re.compile(r"[.;:](?=\s|$)")
KEYS = {"number", "why", "trap", "realDriving", "basis", "citations", "issue"}


def questions() -> dict[int, dict]:
    from build_pack import build

    return {q["number"]: q for q in build()["questions"]}


def digest(value: dict) -> str:
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:16]


def whole_quotes(quote: str, body: str) -> list[int]:
    """Where the quote stands in the article as whole words, without a negation cut off before it."""
    quote = normalize(quote)
    at = [m.start() for m in re.finditer(re.escape(quote), body)]
    return [i for i in at
            if not (i and body[i - 1].isalnum() and quote[0].isalnum())
            and not (body[i + len(quote):][:1].isalnum() and quote[-1].isalnum())
            and not NEGATION_RE.search(body[:i])]


def with_exception(citation: dict) -> dict:
    """Extend a quote that stops right before an exception, when the whole clause still fits."""
    body, quote = sections(citation["docId"]).get(citation["article"], ""), normalize(citation["quote"])
    for start in whole_quotes(quote, body)[:1]:
        rest = body[start + len(quote):]
        end = CLAUSE_END_RE.search(rest)
        if re.match(r",? *(trừ|hoặc có nhưng)\b", rest) and end and len(quote) + end.start() <= QUOTE[1]:
            return citation | {"quote": quote + rest[:end.start()]}
    return citation


def is_cut(citation: dict) -> bool:
    """The sentence goes on after the quote, so the reader must see an ellipsis."""
    body, quote = sections(citation["docId"])[citation["article"]], normalize(citation["quote"])
    rest = body[whole_quotes(quote, body)[0] + len(quote):].lstrip()
    return bool(rest) and quote[-1] not in ".;:" and rest[0] not in ".;:"


def citation_problems(c: dict) -> list[str]:
    found = []
    where = f"{c.get('docId')} {c.get('article')}"
    if set(c) != {"docId", "article", "quote"}:
        found.append(f"citation {where}: needs exactly docId, article, quote")
    elif c["docId"] not in json.loads(INDEX.read_text()):
        found.append(f"citation {where}: unknown document")
    elif (body := sections(c["docId"]).get(c["article"])) is None:
        found.append(f"citation {where}: no such article")
    elif not QUOTE[0] <= len(c["quote"]) <= QUOTE[1]:
        found.append(f"citation {where}: quote length {len(c['quote'])} outside {QUOTE}")
    elif not whole_quotes(c["quote"], body):
        found.append(f"citation {where}: quote is not in the article word for word, or a negation before it was cut off")
    return found


def problems(item: dict, known: dict[int, dict]) -> list[str]:
    """Everything wrong with one drafted explanation, in words an author can act on."""
    found = []
    q = known.get(item.get("number"))
    if q is None:
        return [f"unknown question {item.get('number')}"]
    if extra := set(item) - KEYS:
        found.append(f"unexpected keys {sorted(extra)}")
    for field, limit in LIMITS.items():
        text = item.get(field)
        if text is None and field != "why":
            continue
        if not isinstance(text, str) or not text.strip():
            found.append(f"{field} is empty")
        elif len(text) > limit:
            found.append(f"{field} has {len(text)} characters, limit {limit}")
        elif q["shuffle"] and OPTION_REF_RE.search(text):
            found.append(f"{field} refers to an option by number, but options are shuffled")
    basis, citations = item.get("basis"), item.get("citations", [])
    if basis not in {"law", "technical", "unverified"}:
        found.append("basis must be law, technical or unverified")
    if (basis == "law") != bool(citations):
        found.append("citations are required for basis law, and only there")
    if basis == "unverified" and not item.get("issue"):
        found.append("unverified needs an issue saying what is missing")
    found += [text for c in citations for text in citation_problems(c)]
    return found


def check(paths: list[Path]) -> None:
    known = questions()
    seen: set[int] = set()
    bad = 0
    for path in paths:
        for item in json.loads(path.read_text()):
            found = problems(item, known)
            if item.get("number") in seen:
                found.append("drafted twice")
            seen.add(item.get("number"))
            for text in found:
                bad += 1
                print(f"{path.name} Q{item.get('number')}: {text}")
    print(f"{len(seen)} explanations, {bad} problems")
    if bad:
        sys.exit(1)


def batches(folder: Path) -> None:
    known = questions()
    order = ["signs", "priority", "safety", "maneuvers", "technique", "general"]
    ranked = sorted(known.values(), key=lambda q: (order.index(q["topics"][0]), q["number"]))
    folder.mkdir(parents=True, exist_ok=True)

    def view(q: dict, answer: bool) -> dict:
        keys = ["number", "text", "options"] + (["correct", "topics", "shuffle", "lawNote"] if answer else [])
        return {k: q[k] for k in keys if k in q} | {"images": [str(OUT / "images" / f) for f in q["images"]]}

    # Consecutive questions stay together, so one author sees similar signs side by side.
    for topic in order:
        rows = [q for q in ranked if q["topics"][0] == topic]
        count = max(1, round(len(rows) / BATCH))
        for i in range(count):
            part = rows[i * len(rows) // count:(i + 1) * len(rows) // count]
            path = folder / f"{topic}-{i + 1}.json"
            path.write_text(json.dumps([view(q, True) for q in part], ensure_ascii=False, indent=1))
            print(path.name, len(part), part[0]["number"], "-", part[-1]["number"])
    figures = [q for q in known.values() if q["chapter"] == 6]
    for i in range(3):
        part = figures[i * len(figures) // 3:(i + 1) * len(figures) // 3]
        (folder / f"blind-{i + 1}.json").write_text(
            json.dumps([view(q, False) for q in part], ensure_ascii=False, indent=1))
    print("blind", len(figures))


def blind(paths: list[Path]) -> None:
    known = questions()
    solved = {i["number"]: i for p in paths for i in json.loads(p.read_text())}
    expected = {n for n, q in known.items() if q["chapter"] == 6}
    if missing := expected - set(solved):
        print("not solved:", sorted(missing))
    wrong = [n for n in sorted(expected & set(solved)) if solved[n]["answer"] != known[n]["correct"]]
    print(f"{len(expected & set(solved)) - len(wrong)}/{len(expected)} agree")
    for n in wrong:
        print(f"Q{n}: solved {solved[n]['answer']}, official {known[n]['correct']}: {solved[n]['reason']}")


def merged(drafts: list[dict], reviews: list[dict], doubts: dict | None = None, seals: dict | None = None) -> list[dict]:
    """Apply the second reader's verdicts. Nothing is "verified" without one.

    An open issue also blocks "verified" unless it is listed as harmless, and so does any
    change made after the second reader's text was sealed.
    """
    caveats = (doubts or {}).get("caveats", {})
    harmless = (doubts or {}).get("harmless", [])
    verdicts = {r["number"]: r for r in reviews}
    out = []
    for draft in sorted(drafts, key=lambda d: d["number"]):
        review = verdicts.get(draft["number"])
        item = draft
        if review and review["verdict"] != "ok":
            item = review["replacement"]
            if item["number"] != draft["number"]:
                raise ValueError(f"replacement for Q{draft['number']} is about Q{item['number']}")
        confirmed = review is not None and review["verdict"] != "unverified" and item["basis"] != "unverified"
        clean = {k: v for k, v in item.items() if v not in (None, "")}
        clean["citations"] = [with_exception(c) for c in item.get("citations", [])]
        number = clean["number"]
        if caveat := caveats.get(str(number)):
            clean["caveat"] = caveat
        confirmed &= not caveat and ("issue" not in clean or number in harmless)
        confirmed &= seals is None or seals.get(str(number)) == digest(clean)
        out.append(clean | {"status": "verified" if confirmed else "needs_review"})
    return out


def group_problems(groups: list[dict], known: dict[int, dict]) -> list[str]:
    found, owner, ids = [], {}, set()
    for g in groups:
        name = g.get("id")
        if set(g) != {"id", "title", "difference", "members"} or not re.fullmatch(r"[a-z0-9-]+", str(name)):
            found.append(f"{name}: needs exactly id (a-z, 0-9, -), title, difference, members")
            continue
        if name in ids:
            found.append(f"{name}: id used twice")
        ids.add(name)
        if not 5 <= len(g["title"]) <= 60 or not 20 <= len(g["difference"]) <= 320:
            found.append(f"{name}: title must be 5-60 characters, difference 20-320")
        if not 2 <= len(g["members"]) <= 8:
            found.append(f"{name}: needs 2-8 members")
        if any(OPTION_REF_RE.search(t) for t in [g["difference"], *(str(m.get("label")) for m in g["members"])]):
            found.append(f"{name}: refers to an option by number")
        for m in g["members"]:
            n = m.get("number")
            if set(m) != {"number", "label"} or n not in known or not 3 <= len(m["label"]) <= 80:
                found.append(f"{name}: bad member {m}")
            elif n in owner:
                found.append(f"{name}: Q{n} is already in {owner[n]}")
            owner[n] = name
    return found


def load(name: str) -> list[dict]:
    return [i for p in sorted((WORK / name).glob("*.json")) for i in json.loads(p.read_text())]


def seals() -> dict:
    path = WORK / "sealed.json"
    return json.loads(path.read_text()) if path.exists() else {"explanations": {}, "groups": {}}


def seal() -> None:
    """Run only after a second reader has read every text as it now stands."""
    items = merged(load("drafts"), load("reviews"), json.loads((WORK / "doubts.json").read_text()))
    record = {
        "explanations": {str(i["number"]): digest({k: v for k, v in i.items() if k != "status"}) for i in items},
        "groups": {g["id"]: digest(g) for g in json.loads((WORK / "groups.json").read_text())},
    }
    (WORK / "sealed.json").write_text(json.dumps(record, indent=1) + "\n")
    print(f"sealed {len(record['explanations'])} explanations, {len(record['groups'])} groups")


def merge() -> None:
    known = questions()
    doubts = json.loads((WORK / "doubts.json").read_text())
    result = merged(load("drafts"), load("reviews"), doubts, seals()["explanations"])
    own = {"status", "caveat"}
    bad = [(i["number"], t) for i in result for t in problems({k: v for k, v in i.items() if k not in own}, known)]
    if bad:
        sys.exit("\n".join(f"Q{n}: {t}" for n, t in bad))
    (WORK / "explanations.json").write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n")
    waiting = [i["number"] for i in result if i["status"] == "needs_review"]
    print(f"{len(result)}/600 explanations, {len(waiting)} not verified: {waiting}")


if __name__ == "__main__":
    match sys.argv[1:]:
        case ["batches", folder]:
            batches(Path(folder))
        case ["check", *paths] if paths:
            check([Path(p) for p in paths])
        case ["blind", *paths] if paths:
            blind([Path(p) for p in paths])
        case ["groups"]:
            items = json.loads((WORK / "groups.json").read_text())
            found = group_problems(items, questions())
            print("\n".join(found) or f"{len(items)} groups, {sum(len(g['members']) for g in items)} questions, 0 problems")
            sys.exit(bool(found))
        case ["seal"]:
            seal()
        case ["merge"]:
            merge()
        case _:
            sys.exit(__doc__)
