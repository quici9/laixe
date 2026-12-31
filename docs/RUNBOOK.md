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
- Không đưa file sao lưu lên repo này (repo công khai).

## Sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| Chưa mở được dữ liệu | Có mạng rồi bấm Thử lại; app cần mạng ở lần mở đầu tiên |
| Không thấy hình khi offline | Mở app lúc có mạng, chờ dòng "Học được khi không có mạng" |
| Mở app thấy 0 câu đã học | Kiểm tra có mở đúng biểu tượng trên màn hình chính không; nếu đúng, nhập bản sao lưu |
| Chưa lưu được câu trả lời | Máy hết dung lượng; giải phóng rồi thử lại, chưa thoát khỏi câu đó |

Câu hỏi bị báo lỗi được lưu trên máy và nằm trong mục `reports` của file sao lưu.
