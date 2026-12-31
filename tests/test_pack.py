import json

from build_pack import PACK, build, can_shuffle


def test_committed_pack_matches_the_reviewed_data():
    assert json.loads((PACK / "pack.json").read_text()) == build()


def test_every_figure_is_shipped():
    pack = build()
    used = {f for q in pack["questions"] for f in q["images"]}
    assert used == {f.name for f in (PACK / "images").iterdir()}


def test_options_that_refer_to_each_other_keep_their_order():
    assert not can_shuffle([{"text": "Bị phạt tiền."}, {"text": "Cả hai ý trên."}])
    assert not can_shuffle([{"text": "Biển 1."}, {"text": "Biển 2."}])
    assert not can_shuffle([{"text": "Xe con."}, {"text": "Cả 2 xe đều đúng."}])
    assert can_shuffle([{"text": "Bắt buộc."}, {"text": "Không bắt buộc."}])
