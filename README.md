# LaiChac

Web app học lý thuyết lái xe hạng B, chạy offline trên iPhone.

- App: https://quici9.github.io/laixe/
- Thiết kế: `thiet-ke-app-hoc-lai-xe.md`
- Triển khai, cập nhật, sao lưu, xử lý sự cố: `docs/RUNBOOK.md`

Trạng thái: Giai đoạn 2 (phiên học hằng ngày, lịch ôn, offline, sao lưu). Chưa có phần giải thích, thi thử và tiến độ chi tiết.

## Dữ liệu

    uv sync
    uv run python pipeline/phase1.py extract
    uv run python pipeline/phase1.py compare data/work/phase1/blind.json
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
