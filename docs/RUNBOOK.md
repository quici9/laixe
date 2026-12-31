# Vận hành LaiChac

## Triển khai

Đẩy lên `main` là GitHub Actions (`.github/workflows/deploy.yml`) chạy toàn bộ test rồi đưa `app/dist` lên GitHub Pages. Test hỏng thì bản cũ vẫn chạy.

- Cài đặt một lần: Settings → Pages → Source: **GitHub Actions**.
- Quay lại bản trước: `git revert` commit lỗi rồi đẩy lên. Không đổi cấu trúc IndexedDB khi revert.
- Không đổi tên repo, tài khoản hay đường dẫn `/laixe/`: iPhone sẽ coi là app khác và không thấy tiến độ cũ. Nếu buộc phải đổi, sao lưu trước rồi nhập lại.

## Cài trên iPhone

1. Mở https://quici9.github.io/laixe/ bằng Safari.
2. Chia sẻ → **Thêm vào MH chính**. Cài trước khi học, vì tiến độ trong tab Safari có thể không đi theo.
3. Mở LaiChac từ màn hình chính khi còn mạng, chờ dòng **Học được khi không có mạng** (tải khoảng 6 MB, có hiện phần trăm; thoát giữa chừng thì lần mở sau tải tiếp).

Có bản mới thì trang chính hiện nút cập nhật. Tiến độ không bị ảnh hưởng.

## Sao lưu và gộp hai máy

Tiến độ chỉ nằm trong máy. Xóa app hoặc xóa dữ liệu trang web là mất.

- **Cài đặt và sao lưu → Sao lưu**: iPhone mở menu chia sẻ, chọn **Lưu vào Tệp**. Trên máy tính thì file được tải về.
- **Chọn file sao lưu**: gộp vào dữ liệu đang có, không ghi đè, nhập lại nhiều lần không bị trùng.
- Từ Giai đoạn 4, file sao lưu có thêm kết quả thi thử (`version` 2). App mới vẫn đọc được file cũ; app cũ từ chối file mới. Mở app khi có mạng trên cả hai máy để cập nhật trước khi gộp.
- Đề đang làm dở không nằm trong file sao lưu.
- Không đưa file sao lưu lên repo này (repo công khai).

## Sửa giải thích, cập nhật văn bản luật

Sửa một câu giải thích:

1. Nếu câu đó có mục `fix` hoặc `unverified` trong `data/work/phase3/reviews/`, sửa `replacement` ở đó (file xếp sau theo tên được ưu tiên). Nếu không, sửa trong `drafts/`. Nhóm dễ nhầm sửa trong `groups.json`.
2. Chạy `phase3.py merge` rồi `build_pack.py`. Nội dung vừa sửa tự chuyển thành "Chưa xác minh".
3. Sau khi một người khác đã đọc lại, chạy `phase3.py seal`, rồi `merge` và `build_pack.py` lần nữa.
4. Chạy `pytest`, commit và push.

Câu còn thiếu căn cứ được ghi trong `data/work/phase3/doubts.json`; lời ở đó hiện cho người học.

Sửa thẻ "Luật và hậu quả": sửa `data/work/phase4/cards.json`, chạy `phase4.py check` rồi `build_pack.py`. Thẻ vừa sửa hiện "Chưa xác minh" cho đến khi có người khác đọc lại và chạy `phase4.py seal`.

Khi cấu trúc đề thi thay đổi: sửa `data/config/exams.json` (số câu, thời gian, điểm đạt, phân bổ, ngày hiệu lực), chạy `build_pack.py`, `pytest`, `npm test`. Không xóa cấu hình cũ khi người học có thể đang làm dở đề theo cấu hình đó.

Khi văn bản luật thay đổi:

1. Tải PDF có chữ từ Công báo vào một thư mục riêng ngoài repo.
2. Sửa mục tương ứng trong `data/sources/index.json`: tên file, URL, SHA-256, `version`, `checkedAt`.
3. Chạy `uv run python pipeline/sources.py extract <thư mục PDF>`.
4. Chạy `phase3.py check`. Câu nào có đoạn trích không còn khớp sẽ bị liệt kê; viết lại các câu đó.
5. Đọc lại cả các câu vẫn khớp nhưng dẫn điều vừa sửa: máy chỉ so chữ, không hiểu nghĩa.

Nghị định 168/2024 đang lưu bản gốc. Trước khi trích, xem điều đó có bị Nghị định 238/2026 sửa không.

## Sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| Chưa mở được dữ liệu | Có mạng rồi bấm Thử lại; app cần mạng ở lần mở đầu tiên |
| Không thấy hình khi offline | Mở app lúc có mạng, chờ dòng "Học được khi không có mạng" |
| Mở app thấy 0 câu đã học | Kiểm tra có mở đúng biểu tượng trên màn hình chính không; nếu đúng, nhập bản sao lưu |
| Chưa lưu được câu trả lời | Máy hết dung lượng; giải phóng rồi thử lại, chưa thoát khỏi câu đó |

Câu hỏi bị báo lỗi được lưu trên máy và nằm trong mục `reports` của file sao lưu.
