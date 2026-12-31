# LaiChac

Web app học lý thuyết lái xe hạng B. Thiết kế: `thiet-ke-app-hoc-lai-xe.md`.
Trạng thái: Giai đoạn 1 (đủ 600 câu), chờ người dùng rà và xác nhận.

    uv sync
    uv run python pipeline/phase1.py extract
    uv run python pipeline/phase1.py compare data/work/phase1/blind.json
    uv run pytest

Trang rà: `data/work/phase1/review.html`.
