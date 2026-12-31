import json

import pytest

from build_pack import EXPLANATIONS, build
from phase3 import WORK, digest, group_problems, load, merged, seals, with_exception, problems, questions
from sources import sections

GOOD = {
    "number": 301,
    "why": "Biển 1 có hình ô tô, cấm mọi xe cơ giới trừ xe máy hai bánh.",
    "basis": "law",
    "citations": [{"docId": "tocdo", "article": "Điều 9", "quote": "Tốc độ khai thác tối đa cho phép trên đường cao tốc là 120 km/h."}],
}


def with_quote(**change):
    return GOOD | {"citations": [GOOD["citations"][0] | change]}


@pytest.fixture(scope="module")
def known():
    return questions()


def test_a_correct_quote_passes(known):
    assert problems(GOOD, known) == []


@pytest.mark.parametrize("change", [
    {"quote": "Tốc độ khai thác tối đa cho phép trên đường cao tốc là 130 km/h."},
    {"article": "Điều 8"},
    {"article": "Điều 99"},
    {"docId": "nd168"},
])
def test_wrong_quotes_fail(known, change):
    assert len(problems(with_quote(**change), known)) == 1


def test_a_missing_basis_or_reason_fails(known):
    assert problems(GOOD | {"citations": []}, known)
    assert problems(GOOD | {"basis": "technical"}, known)
    assert problems({"number": 1, "why": "Vì vậy.", "basis": "unverified"}, known)


def test_option_numbers_are_rejected_when_shuffled(known):
    number = next(n for n, q in known.items() if q["shuffle"])
    item = {"number": number, "why": "Đáp án 2 đúng theo luật.", "basis": "technical"}
    assert problems(item, known)


def test_tables_keep_their_numbers():
    assert "60 < V ≤ 80 55 80 < V ≤ 100 70 100 < V ≤ 120 100" in sections("tocdo")["Điều 11"]


def test_every_article_was_extracted():
    for doc, last in {"ttatgt": 89, "duongbo": 86, "tocdo": 12}.items():
        assert {f"Điều {n}" for n in range(1, last + 1)} <= set(sections(doc))
    assert {"B.7", "C.7", "D.1", "E.1", "Vạch 1.1", "Vạch 7.3"} <= set(sections("qcvn41"))


def test_nothing_is_verified_without_a_second_reader():
    fixed = GOOD | {"why": "Đã sửa."}
    doubtful = GOOD | {"basis": "unverified", "citations": [], "issue": "thiếu căn cứ"}

    def status(*reviews):
        return merged([GOOD], list(reviews))[0]

    assert status()["status"] == "needs_review"
    assert status({"number": 301, "verdict": "ok"})["status"] == "verified"
    assert status({"number": 301, "verdict": "fix", "replacement": fixed})["why"] == "Đã sửa."
    assert status({"number": 301, "verdict": "unverified", "replacement": doubtful})["status"] == "needs_review"


def test_published_explanations_all_pass_the_quote_check(known):
    """The phase gate: every quote shipped to the app exists word for word in its article."""
    shipped = [q for q in build()["questions"] if "explanation" in q]
    assert len(shipped) == (600 if EXPLANATIONS.exists() else 0)
    for q in shipped:
        note = {k: v for k, v in q["explanation"].items() if k not in {"status", "caveat"}} | {"number": q["number"]}
        # The ellipsis is added when the pack is built, where the sentence goes on.
        note["citations"] = [c | {"quote": c["quote"].removesuffix(" …")} for c in note["citations"]]
        if note["basis"] == "unverified":
            assert q["explanation"]["status"] == "needs_review"
            note["issue"] = "kept in explanations.json"
        assert problems(note, known) == []


def test_groups_are_sound(known):
    member = {"number": 301, "label": "Biển 1"}
    group = {"id": "g", "title": "Nhóm thử", "difference": "Khác nhau ở hình vẽ.", "members": [member, {"number": 302, "label": "Biển 2"}]}
    assert group_problems([group], known) == []
    assert group_problems([group, group | {"id": "h"}], known)
    assert group_problems([group | {"members": [member]}], known)
    if (WORK / "groups.json").exists():
        assert group_problems(json.loads((WORK / "groups.json").read_text()), known) == []


def test_quote_must_not_lose_its_negation(known):
    cut = {"docId": "ttatgt", "article": "Điều 14", "quote": "được cản trở đối với xe xin vượt"}
    assert problems(GOOD | {"citations": [cut]}, known)
    assert not problems(GOOD | {"citations": [cut | {"quote": "không " + cut["quote"]}]}, known)


def test_quote_is_extended_to_its_exception():
    exceptions = [c for i in merged(load("drafts"), load("reviews")) for c in i["citations"] if ", trừ " in c["quote"]]
    whole = exceptions[0]
    assert with_exception(whole | {"quote": whole["quote"].split(", trừ ")[0]})["quote"].startswith(whole["quote"].split(", trừ ")[0] + ", trừ ")


def test_doubts_and_later_edits_remove_verified():
    ok = [{"number": 301, "verdict": "ok"}]
    noted = GOOD | {"issue": "chưa rõ"}

    def status(draft, doubts=None, seal=None):
        return merged([draft], ok, doubts, seal)[0]["status"]

    assert status(noted) == "needs_review"
    assert status(noted, {"harmless": [301]}) == "verified"
    assert status(GOOD, {"caveats": {"301": "Thiếu căn cứ."}}) == "needs_review"
    sealed = {"301": digest({k: v for k, v in merged([GOOD], ok)[0].items() if k != "status"})}
    assert status(GOOD, None, sealed) == "verified"
    assert status(GOOD | {"why": "Đã sửa sau khi rà."}, None, sealed) == "needs_review"


def test_everything_unverified_tells_the_learner_why():
    items = json.loads(EXPLANATIONS.read_text())
    assert [i["number"] for i in items if i["status"] == "needs_review" and "caveat" not in i] == []
    assert len(seals()["explanations"]) == 600
