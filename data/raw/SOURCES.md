# Nguồn dữ liệu

Ngày tải và kiểm tra: 31/12/2026.

| File | Nguồn | SHA-256 |
|---|---|---|
| `bo-600-cau-hoi-csgt.pdf` (188 trang) | https://taplai.app/tai-lieu/bo-600-cau-hoi-sat-hach-lai-xe-cuc-csgt.pdf | `6a6dab8543eb334b36ac9de6abcd938e864f2e0e915be27c3a2157ee6e518575` |
| `huong-dan-so-2262-csgt-p5.pdf` | https://cdn.thuvienphapluat.vn/uploads/khoinghiep/2025/05/14/huong-dan-so-2262-csgt-p5.pdf | `dcb0b42473a23af3b006ed07cfd3a728254eb3d5263f6a26d0536c576d69e634` |

Bộ 600 câu tải từ trang đăng lại, nhưng trùng SHA-256 với [bản trên máy chủ của Cục CSGT](https://csgtmedia.bocongan.gov.vn/upload/services/725823572_600%20c%C3%A2u%20h%E1%BB%8Fi%20d%C3%B9ng%20cho%20s%C3%A1t%20h%E1%BA%A1ch%20GPLX%20c%C6%A1%20gi%E1%BB%9Bi%20%C4%91%C6%B0%E1%BB%9Dng%20b%E1%BB%99.pdf) (kiểm ngày 31/12/2026).

## Quy định thi hạng B từ 01/3/2027

Đã đọc nguyên văn [Thông tư 108/2026/TT-BCA](https://congbaocdn.chinhphu.vn/180507251028987904/2026/7/23/470055-1784712374_v1_1784768048_signed.pdf) trên Công báo (thân thông tư và Phụ lục III mục A):

- 50 câu, 33 phút, đạt từ 45 điểm, mỗi câu 1 điểm (Phụ lục III, mục A).
- Thông tư không nêu câu điểm liệt cho hạng B và không nêu số câu theo chủ đề. Đây là sự im lặng của văn bản, không phải câu chữ bãi bỏ.
- Thi lại lý thuyết từ 01/3/2027 cũng theo đề 50 câu (Điều 42 khoản 2).
- Đến hết 28/02/2027 vẫn theo [Thông tư 12/2025/TT-BCA](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2025/2/44366/55281-1-2025471-47212-2025-tt-bca.pdf): 30 câu, 20 phút, đạt từ 27, có một câu điểm liệt.
- Nội dung lý thuyết mới áp dụng từ 01/3/2027 (Điều 41 khoản 2).
- Cục CSGT xây dựng bộ câu hỏi (Điều 36 khoản 1 điểm b).

Phân bổ đề 50 câu trong `data/config/exams.json` là tạm tính (`distributionOfficial: false`).

## Văn bản luật dùng cho phần giải thích

Bản chữ nằm ở `data/sources/`; SHA-256 từng PDF ở `data/sources/index.json`. Ngày kiểm tra: 31/12/2026.

| Mã | Văn bản | Phiên bản | File |
|---|---|---|---|
| `ttatgt` | Luật Trật tự, an toàn giao thông đường bộ 36/2024/QH15 | Văn bản hợp nhất 55/VBHN-VPQH ngày 23/3/2026, gồm sửa đổi của Luật 118/2025/QH15 | [1](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/3/55-vbhn-vpqh.pdf) |
| `duongbo` | Luật Đường bộ 35/2024/QH15 | Văn bản hợp nhất 144/2026/VBHN-LQ-VPQH ngày 23/9/2026, gồm sửa đổi có hiệu lực từ 01/3/2027 | [1](https://congbaocdn.chinhphu.vn/180507251028987904/2026/9/25/470557-1790320662_v1_1790330367_signed.pdf) |
| `tocdo` | Thông tư 38/2024/TT-BGTVT về tốc độ và khoảng cách an toàn | Văn bản hợp nhất 74/2026/VBHN-TT-BXD | [1](https://mt.gov.vn/Images/FileVanBan/BXD_74-2026-VBHN-TT-BXD_15092026.pdf) |
| `qcvn41` | QCVN 41:2024/BGTVT về báo hiệu đường bộ | Ban hành kèm Thông tư 51/2024/TT-BGTVT, bản đăng Công báo | [1](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2024/11/43387/53148-1-20241359-136051-2024-tt-bgtvt.pdf), [2](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2024/11/43387/53152-1-20241361-136251-2024-tt-bgtvt.pdf), [3](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2024/11/43387/53155-1-20241363-136451-2024-tt-bgtvt.pdf) |
| `nd168` | Nghị định 168/2024/NĐ-CP về xử phạt giao thông đường bộ | Bản gốc đăng Công báo. Các đoạn trích đã đối chiếu, không bị Nghị định 238/2026/NĐ-CP sửa đổi | [1](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2024/12/43733/54010-1-202575-76168-2024-nd-cp.pdf), [2](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2024/12/43733/54013-1-202577-78168-2024-nd-cp.pdf) |
| `nd238` | Nghị định 238/2026/NĐ-CP sửa đổi Nghị định 168/2024/NĐ-CP | Hiệu lực từ 15/8/2026 | [1](https://congbaocdn.chinhphu.vn/180507251028987904/2026/7/13/469913-1783914973_v1_1783915444_signed.pdf) |
| `nd89` | Nghị định 89/2026/NĐ-CP về kiểm định và niên hạn xe cơ giới | Hiệu lực từ 01/7/2026 | [1](https://congbaocdn.chinhphu.vn/180507251028987904/2026/4/13/469237-1776072287_v1_1776073652_signed.pdf) |
| `blhs` | Bộ luật Hình sự 36/2026/QH16 | Hiệu lực từ 01/3/2027 | [1](https://congbaocdn.chinhphu.vn/180507251028987904/2026/12/22/472086-1797911249_v1_1797911454_signed.pdf) |
| `nd81` | Nghị định 81/2026/NĐ-CP về xử phạt giao thông đường sắt | Hiệu lực từ 15/5/2026 | [1](https://congbaocdn.chinhphu.vn/180507251028987904/2026/4/8/469163-1775443026_v1_1775610372_signed.pdf) |
| `nd67` | Nghị định 67/2023/NĐ-CP về bảo hiểm bắt buộc | Hiệu lực từ 06/9/2023. Nghị định 220/2026/NĐ-CP đổi cụm từ "người thứ ba" thành "bên thứ ba" | [1](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2023/9/40096/46430-1-20231017-101867-2023-nd-cp.pdf) |
| `nd279` | Nghị định 279/2025/NĐ-CP về Quỹ giảm thiểu thiệt hại tai nạn giao thông đường bộ | Hiệu lực từ 15/12/2025 | [1](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2025/10/46453/59467-1-20251535-1536279-2025-nd-cp.pdf) |

Chưa có trong kho nguồn: Bộ luật Lao động, quy chuẩn kỹ thuật xe cơ giới. Các câu cần chúng đang ghi "Chưa xác minh".

## Cần kiểm tra lại trước ngày thi

- Bộ câu hỏi thay thế bộ 600 câu: báo chí nói sẽ có, chưa tìm thấy văn bản ban hành.
- QCVN 41 mới thay QCVN 41:2024: đã qua hội đồng thẩm định tháng 11/2026, chưa thấy ban hành.
- Thông tư sửa đổi Thông tư 38/2024 về tốc độ, khoảng cách: mới là dự thảo.
- Nghị định 168/2024: Chính phủ yêu cầu sửa theo hướng giảm phạt tiền với lỗi nhẹ ([tin trên cổng Chính phủ](https://xaydungchinhsach.chinhphu.vn/ra-soat-sua-doi-quy-dinh-xu-phat-vi-pham-giao-thong-duong-bo-119261218181849011.htm)), trình trong quý I/2027. Đây là chỉ đạo, chưa phải quy định. Khi có bản mới phải rà lại thẻ mức phạt, trừ điểm.
- Luật Xử lý vi phạm hành chính 40/2026/QH16 có hiệu lực từ 01/01/2028, không đổi khung phạt trong Nghị định 168.
- Bộ luật Hình sự 36/2026/QH16 đổi số điều so với bộ luật cũ (260 thành 247, 264 thành 251, 266 thành 253). Thẻ hình sự viết theo bộ luật mới.

Các câu bị ảnh hưởng bởi thay đổi luật đã biết: `data/work/law_review.json`.
Lượt rà này dựa trên chữ, chưa xét hình biển báo và sa hình.
