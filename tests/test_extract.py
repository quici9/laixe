from collections import Counter

import pytest

from extract import CHAPTERS, Option, Question, parse, resolve
from phase0 import PDF, SIZES, differences, group, sample


@pytest.fixture(scope="module")
def bank():
    return parse(PDF)


def make(*coverage, text="Câu hỏi?"):
    q = Question(1, text=text)
    q.options = [Option(i, "x", 10, u) for i, u in enumerate(coverage, 1)]
    resolve(q)
    return q


def test_single_underlined_option_is_the_answer():
    assert make(0, 10, 0).correct == 2


@pytest.mark.parametrize("coverage", [(0, 0), (10, 10), (10, 4), (0, 5)])
def test_unclear_underline_is_never_guessed(coverage):
    q = make(*coverage)
    assert q.correct is None
    assert any("ambiguous" in i for i in q.issues)


def test_bank_is_complete(bank):
    assert [q.number for q in bank] == list(range(1, 601))
    counts = Counter(q.chapter for q in bank)
    assert [counts[i] for i in range(1, 7)] == [b - a + 1 for a, b in CHAPTERS]
    assert all(len(q.options) >= 2 and q.correct for q in bank)


def test_side_by_side_options(bank):
    q = bank[301]
    assert [o.text for o in q.options] == [
        "Cả ba biển.", "Biển 2 và biển 3.", "Biển 1 và biển 3.", "Biển 1 và biển 2.",
    ]
    assert q.correct == 4
    assert [o.text for o in bank[351].options] == ["Biển 1.", "Biển 2.", "Cả hai biển."]


def test_question_spanning_pages(bank):
    assert bank[165].pages == [38, 39]
    assert len(bank[165].options) == 3


def test_sample_is_stable_and_stratified(bank):
    first, second = sample(bank), sample(bank)
    assert [q.number for q in first] == [q.number for q in second]
    assert Counter(group(q) for q in first) == SIZES


def test_differences_reports_answer_mismatch():
    q = {"correct": 1, "text": "a", "options": [{"key": 1, "text": "b"}], "images": []}
    same = {"correct": 1, "text": "a", "options": [{"key": 1, "text": "b"}], "has_figure": False}
    assert differences(q, same) == []
    assert differences(q, {**same, "correct": 2}) == ["answer: underline=1 blind=2"]
    assert differences(q, None) == ["blind read missing"]
