# LaiChac

Web app học lý thuyết lái xe hạng B, chạy offline trên iPhone.

- App: https://quici9.github.io/laixe/
- Thiết kế: `thiet-ke-app-hoc-lai-xe.md`
- Triển khai, cập nhật, sao lưu, xử lý sự cố: `docs/RUNBOOK.md`

Trạng thái: Giai đoạn 4 (phiên học hằng ngày, lịch ôn, offline, sao lưu, giải thích kèm căn cứ, nhóm dễ nhầm, thi thử, tiến độ, thẻ luật và hậu quả).

Phần giải thích, nhóm dễ nhầm và thẻ luật do AI viết, một lượt AI khác rà lại. Máy đối chiếu từng chữ các đoạn trích với văn bản nguồn. Câu chưa đủ căn cứ hiện "Chưa xác minh".

## Dữ liệu

    uv sync
    uv run python pipeline/phase1.py extract
    uv run python pipeline/phase1.py compare data/work/phase1/blind.json
    uv run python pipeline/phase3.py check data/work/phase3/drafts/*.json
    uv run python pipeline/phase3.py groups
    uv run python pipeline/phase3.py merge
    uv run python pipeline/phase4.py check
    uv run python pipeline/build_pack.py
    uv run pytest

Biên bản rà 600 câu: `data/work/phase1/REVIEW.md`.

## App

Cần Node 22.

    cd app
    npm ci
    npm run dev
    npm test
    npm run build && npx playwright install webkit chromium && npm run e2e
