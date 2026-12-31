# Nguồn dữ liệu

Ngày tải và kiểm tra: 31/12/2026.

| File | Nguồn | SHA-256 |
|---|---|---|
| `bo-600-cau-hoi-csgt.pdf` (188 trang) | https://taplai.app/tai-lieu/bo-600-cau-hoi-sat-hach-lai-xe-cuc-csgt.pdf | `6a6dab8543eb334b36ac9de6abcd938e864f2e0e915be27c3a2157ee6e518575` |
| `huong-dan-so-2262-csgt-p5.pdf` | https://cdn.thuvienphapluat.vn/uploads/khoinghiep/2025/05/14/huong-dan-so-2262-csgt-p5.pdf | `dcb0b42473a23af3b006ed07cfd3a728254eb3d5263f6a26d0536c576d69e634` |

Bộ 600 câu là bản đăng lại, chưa đối chiếu được với bản tải trực tiếp từ Cục CSGT.

## Quy định thi hạng B từ 01/3/2027

Đã đọc nguyên văn [Thông tư 108/2026/TT-BCA](https://luatvietnam.vn/giao-thong/thong-tu-108-2026-tt-bca-quy-dinh-sat-hach-cap-giay-phep-lai-xe-va-giay-phep-lai-xe-quoc-te-438989-d1.html) (thân thông tư và Phụ lục III mục A):

- 50 câu, 33 phút, đạt từ 45 điểm, mỗi câu 1 điểm (Phụ lục III, mục A).
- Không thấy quy định câu điểm liệt và không thấy phân bổ theo chủ đề ở mục A.
- Nội dung lý thuyết mới áp dụng từ 01/3/2027 (Điều 41 khoản 2).
- Cục CSGT xây dựng bộ câu hỏi (Điều 36 khoản 1 điểm b).

Phân bổ đề 50 câu trong `data/config/exams.json` là tạm tính (`distributionOfficial: false`).

## Cần kiểm tra lại trước ngày thi

- Bộ câu hỏi thay thế bộ 600 câu: báo chí nói sẽ có, chưa tìm thấy văn bản ban hành.
- QCVN 41 mới thay QCVN 41:2024: đã qua hội đồng thẩm định tháng 11/2026, chưa thấy ban hành.
- Thông tư sửa đổi Thông tư 38/2024 về tốc độ, khoảng cách: mới là dự thảo.
- Bộ luật Hình sự mới, hiệu lực 01/3/2027 theo báo chí: chưa đọc nguyên văn, cần cho phần "Luật và hậu quả".
- Luật Xử lý vi phạm hành chính mới: chưa đọc nguyên văn, chưa rõ ngày hiệu lực.

Các câu bị ảnh hưởng bởi thay đổi luật đã biết: `data/work/law_review.json`.
Lượt rà này dựa trên chữ, chưa xét hình biển báo và sa hình.
