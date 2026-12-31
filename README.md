# LaiChac

Web app học lý thuyết lái xe hạng B. Thiết kế: `thiet-ke-app-hoc-lai-xe.md`.
Trạng thái: Giai đoạn 0 (thử dữ liệu 40 câu), chờ xác nhận.

    uv sync
    uv run python pipeline/phase0.py extract
    uv run python pipeline/phase0.py compare data/work/phase0/blind.json
    uv run pytest

Trang rà: `data/work/phase0/review.html`.
