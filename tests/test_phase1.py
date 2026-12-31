import copy

import pytest

from extract import parse, save_images
from phase0 import PDF
from phase1 import check, critical_numbers, differences, spot_check


@pytest.fixture(scope="module")
def extracted(tmp_path_factory):
    images = tmp_path_factory.mktemp("images")
    questions = parse(PDF)
    save_images(PDF, questions, images)
    return questions, images


def test_full_bank_passes(extracted):
    assert check(extracted[0], critical_numbers(), extracted[1]) == []


def test_critical_list_is_the_official_sixty():
    numbers = critical_numbers()
    assert len(numbers) == 60
    assert {19, 260} <= numbers and 600 not in numbers


@pytest.mark.parametrize("damage, message", [
    (lambda qs: qs.pop(10), "not exactly 1-600"),
    (lambda qs: setattr(qs[0], "correct", None), "question 1: no single correct answer"),
    (lambda qs: qs[0].options.pop(0), "question 1: bad options"),
    (lambda qs: qs[300].images[0].update(file="gone.jpg"), "missing image files"),
    (lambda qs: qs[300].images.clear(), "unused image files"),
    (lambda qs: qs[300].images[0].update(file=qs[301].images[0]["file"]), "used twice"),
])
def test_damage_is_caught(extracted, damage, message):
    questions = copy.deepcopy(extracted[0])
    damage(questions)
    assert any(message in e for e in check(questions, critical_numbers(), extracted[1]))


def test_short_critical_list_is_caught(extracted):
    assert any("critical list" in e for e in check(extracted[0], {19}, extracted[1]))


def test_spot_check_is_thirty_from_sign_and_scenario_chapters():
    questions = [{"number": n, "chapter": 5 if n < 486 else 6} for n in range(301, 601)]
    questions.append({"number": 1, "chapter": 1})
    chosen = spot_check(questions)
    assert len(chosen) == 30 and 1 not in chosen
    assert chosen == spot_check(questions)


def test_differences():
    q = {"correct": 1, "options": [{"key": 1, "text": "Có."}, {"key": 2, "text": "Không."}], "images": []}
    seen = {"correct": 1, "option_count": 2, "correct_text": "Có.", "has_figure": False, "note": ""}
    assert differences(q, seen) == []
    assert differences(q, None) == ["blind read missing"]
    assert len(differences(q, {**seen, "correct": 2, "correct_text": "Không."})) == 2
    assert differences(q, {**seen, "option_count": 3}) == ["options: extracted=2 blind=3"]


def test_superscript_is_kept(extracted):
    for n in range(123, 127):
        assert "125 cm³" in extracted[0][n - 1].options[0].text


def test_sign_numbers_below_pictures_stay_in_the_figure(extracted):
    q = extracted[0][361]
    assert q.text.endswith("trên biển?")
    assert len(q.images) == 1


def test_every_question_has_clean_text_and_at_most_one_figure(extracted):
    assert not [q.number for q in extracted[0] if any("oddly" in i or "more than" in i for i in q.issues)]
