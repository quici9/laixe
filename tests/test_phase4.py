import json

from build_pack import EXAMS, build
from phase4 import CARDS, SEALED, problems, shipped

CARD = {
    "id": "thu",
    "category": "criminal",
    "question": "Gây tai nạn làm chết người thì bị phạt thế nào?",
    "answer": "Bị phạt tiền, cải tạo không giam giữ hoặc phạt tù từ 01 đến 05 năm.",
    "citations": [{"docId": "blhs", "article": "Điều 247", "quote": "Phạm tội trong trường hợp làm chết 03 người trở lên, thì bị phạt tù từ 07 năm đến 15 năm."}],
}


def test_card_checks():
    assert problems([CARD]) == []
    assert problems([CARD, CARD])
    assert problems([CARD | {"category": "khác"}])
    assert problems([CARD | {"citations": []}])
    assert problems([CARD | {"citations": [CARD["citations"][0] | {"quote": "bị phạt tù từ 08 năm đến 15 năm."}]}])


def test_a_card_without_second_reading_is_not_verified():
    assert shipped([CARD])[0]["status"] == "needs_review"


def test_published_cards():
    cards = json.loads(CARDS.read_text())
    assert problems(cards) == []
    assert 30 <= len(cards) <= 40
    assert {c["id"] for c in cards} == set(json.loads(SEALED.read_text()))
    assert all(c["status"] == "verified" for c in build()["cards"])


def test_exam_configurations():
    configs = {c["id"]: c for c in json.loads(EXAMS.read_text())}
    now, until = configs["b-2027"], configs["b-2025"]
    assert (now["total"], now["minutes"], now["pass"], now["criticalFail"]) == (50, 33, 45, False)
    assert (until["total"], until["minutes"], until["pass"], until["criticalFail"]) == (30, 20, 27, True)
    assert all(sum(c["distribution"].values()) == c["total"] and c["pass"] < c["ready"] <= c["total"] for c in configs.values())
