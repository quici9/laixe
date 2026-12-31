# Bản thiết kế: Web app học lý thuyết lái xe hạng B (số tự động)

Tên tạm: **LaiChac**. Ngày viết: 31/12/2026. Người dùng: một người.
Tài liệu này dùng để giao cho Claude Code triển khai.

## 1. Mục tiêu

1. Nắm chắc luật để lái an toàn. Đây là ưu tiên số một.
2. Đậu lý thuyết hạng B theo cấu trúc áp dụng từ 01/3/2027.
3. Học vừa trong 10–15 phút mỗi ngày trên iPhone, thỉnh thoảng trên Mac.

**Không làm:** đăng nhập, backend, quảng cáo, chatbot AI lúc học, 120 tình huống mô phỏng (đã bỏ khỏi kỳ thi từ 01/7/2026), sa hình thực hành, mẹo kiểu "thấy từ X thì chọn đáp án Y".

## 2. Quy định làm căn cứ

| | Đến 28/02/2027 | Từ 01/3/2027 (mặc định của app) |
|---|---|---|
| Số câu / thời gian | 30 câu / 20 phút | 50 câu / 33 phút |
| Điểm đạt | 27 | 45 |
| Câu điểm liệt | 1 câu, sai là trượt | Không còn |
| Văn bản | Công văn 2262/CSGT-P5 | Thông tư 108/2026/TT-BCA, Phụ lục III |

**Chưa rõ tại ngày viết:**
- Chưa tìm thấy công bố bộ câu hỏi riêng cho giai đoạn từ 01/3/2027. Có báo viết đề vẫn lấy từ bộ 600 câu.
- Phụ lục III chỉ ghi tổng 50 câu, không ghi số câu theo từng chương.
- Báo chí cho biết nội dung thi bổ sung luật hình sự về giao thông, xử phạt hành chính và phòng ngừa tai nạn.

Vì vậy, cấu trúc đề và bộ câu hỏi phải là **dữ liệu cấu hình**, không viết cứng trong mã.

### Bộ 600 câu hiện hành

| Chương | Câu số | Số câu | Đề 30 câu | Đề 50 câu (tạm tính) |
|---|---|---|---|---|
| I. Quy định chung, quy tắc giao thông | 1–180 | 180 | 8 | 15 |
| II. Văn hóa, đạo đức, PCCC, cứu nạn | 181–205 | 25 | 1 | 2 |
| III. Kỹ thuật lái xe | 206–263 | 58 | 1 | 2 |
| IV. Cấu tạo, sửa chữa | 264–300 | 37 | 1 | 1 |
| V. Báo hiệu đường bộ | 301–485 | 185 | 9 | 15 |
| VI. Sa hình, xử lý tình huống | 486–600 | 115 | 9 | 15 |
| Câu mất an toàn nghiêm trọng | rải trong I–III | (60) | 1 | không tách riêng |

Cột "50 câu" do bản thiết kế này tự suy ra theo tỷ lệ đề 30 câu. Trong app phải ghi rõ "phân bổ tạm tính".

60 câu mất an toàn nghiêm trọng (Phụ lục 3, Công văn 2262):
19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 30, 32, 34, 35, 47, 48, 52, 53, 55, 58, 63, 64, 65, 66, 67, 68, 70, 71, 72, 73, 74, 85, 86, 87, 88, 89, 90, 91, 92, 93, 97, 98, 102, 117, 163, 165, 167, 197, 198, 206, 215, 226, 234, 245, 246, 252, 253, 254, 255, 260.

Vẫn giữ nhãn cho nhóm này và cho học sớm, vì đây là các lỗi dễ gây tai nạn, dù đề mới bỏ điểm liệt.

## 3. Trải nghiệm học

### 3.1 Phiên học hằng ngày (mặc định 12 phút, chỉnh được 10–15)

Mở app là thấy một nút **Học hôm nay**. Thứ tự:
1. Câu đến hạn ôn.
2. Câu mới, tối đa 10 câu.
3. Câu vừa sai trong phiên được hỏi lại trước khi kết thúc.

Quy tắc:
- Hết giờ thì dừng sau câu hiện tại và lưu ngay. Không bắt học bù.
- Nếu câu ôn ước tính vượt 8 phút, giảm câu mới (có thể về 0).
- Bỏ học vài ngày: mỗi ngày ôn đầy một phiên, phần còn lại để các ngày sau, ưu tiên câu dễ quên nhất và nhóm mất an toàn.
- 10 câu mới/ngày là mức tối đa. Mô phỏng (học đều mỗi ngày, đúng 65% lần đầu, 92% khi ôn): phiên 15 phút hết lượt đầu sau khoảng 63–98 ngày nếu mỗi câu ôn mất 10–20 giây; phiên 12 phút sau khoảng 76–100 ngày nếu mất 10–15 giây, chậm hơn thì quá 120 ngày.

### 3.2 Thứ tự học

Học theo chủ đề thay vì số câu:
1. Biển báo và vạch kẻ đường
2. Quy tắc nhường đường, giao nhau, cùng các câu sa hình tương ứng
3. Nhóm mất an toàn nghiêm trọng, rượu bia, tốc độ, khoảng cách
4. Vượt, lùi, quay đầu, dừng, đỗ, cao tốc, hầm, đường sắt
5. Kỹ thuật lái, ưu tiên xe số tự động
6. Văn hóa, sơ cứu, PCCC, cấu tạo xe, quy định còn lại

Câu về số sàn hoặc hạng xe khác vẫn phải học vì có thể ra trong đề. Gắn nhãn "chủ yếu để thi".

### 3.3 Màn hình câu hỏi

1. Hiện câu hỏi, hình, đáp án. Chạm hình để phóng to.
2. Người học chọn đáp án, hoặc bấm **Không biết** để khỏi đoán mò.
3. Hiện đúng/sai và phần giải thích:
   - **Vì sao:** 1–3 câu ngắn
   - **Vì sao đáp án kia sai:** chỉ nêu bẫy chính
   - **Căn cứ:** điều, khoản và trích đoạn
   - **Khi lái thật:** một hành động cụ thể, ghi rõ là lời khuyên chứ không phải luật
4. Nếu đúng, chọn **Chắc** hoặc **Đoán**. Đúng do đoán vẫn phải ôn lại sớm.
5. Nút **Báo lỗi câu này** luôn có sẵn.

Đảo thứ tự đáp án khi học để tránh nhớ vị trí. Giữ nguyên thứ tự nếu đáp án tham chiếu nhau ("Cả hai ý trên", "ý 1 và ý 2"). Khi thi thử, giữ thứ tự gốc.

### 3.4 Các chế độ khác

- **Dễ nhầm:** đặt cạnh nhau các cặp biển báo, mốc tốc độ, khoảng cách, thứ tự ưu tiên hay bị lẫn. Khi sai một câu, thêm câu cùng nhóm vào phiên sau.
- **Sa hình từng bước:** xác định xe ưu tiên → tín hiệu, biển báo → đường ưu tiên → bên phải trống → hướng rẽ. Bộ quy tắc và thứ tự này phải đối chiếu luật trước khi dùng.
- **Thi thử:** đúng số câu và thời gian theo cấu hình, không hiện đáp án giữa chừng. Khuyến nghị mở sau khi học được 70% số câu, mỗi tuần một đề vào ngày rảnh vì đề dài 33 phút.
- **Luật và hậu quả:** khoảng 30–40 thẻ tự soạn về trách nhiệm hình sự, mức phạt, trừ điểm và phòng ngừa tai nạn. Ghi rõ "Không phải câu hỏi chính thức", không tính vào điểm thi thử.
- **Tra cứu:** tìm theo từ khóa, chủ đề, biển báo.

### 3.5 Tiến độ

Hiện: số câu đã học, số câu nhớ chắc, chủ đề yếu nhất, 5 đề thi thử gần nhất.

**Mức sẵn sàng** phải thận trọng. Với đề 50 câu cần đúng 45, nếu xác suất đúng mỗi câu là 90% thì khả năng đậu chỉ khoảng 62%; ở mức 95% là khoảng 96%. (Tính theo phân phối nhị thức, coi các câu độc lập.) Chỉ hiện "Sẵn sàng" khi đủ cả ba:
- Đã học 100% bộ câu hỏi
- 3 đề thi thử liên tiếp đạt từ 47/50
- Không còn câu mất an toàn nào sai ở lần trả lời gần nhất

## 4. Kiến trúc

- **Dạng app:** PWA tĩnh, chạy offline, thêm vào màn hình chính iPhone.
- **Công nghệ:** Vite, React, TypeScript, Dexie (IndexedDB), `ts-fsrs` cho lịch ôn, `vite-plugin-pwa`.
- **Hosting: GitHub Pages, chi phí 0 đồng** (quyết định 31/12/2026, thay cho Cloudflare Pages).
  - Kho mã `quici9/laixe` để công khai, đẩy code lên là tự triển khai bằng GitHub Actions.
  - Địa chỉ dự kiến `https://quici9.github.io/laixe/`, có sẵn HTTPS. App phải chạy đúng dưới đường dẫn con `/laixe/`.
  - Chỉ dùng file tĩnh. Thêm `noindex`, không đưa dữ liệu cá nhân hay file sao lưu lên kho mã. Tiến độ học chỉ nằm trên máy người dùng.
  - Các trang khác dưới `quici9.github.io` dùng chung origin nên đọc được IndexedDB của app. Đặt tên cơ sở dữ liệu riêng (`laixe`).
  - Chốt địa chỉ trước khi học: đổi địa chỉ sẽ làm app không thấy dữ liệu cũ, phải sao lưu rồi nhập lại.
- **AI:** chỉ dùng Claude Code khi soạn dữ liệu. App không gọi API và không chứa khóa bí mật.

```
data/raw/          PDF gốc, văn bản luật, kèm SHA-256 và nguồn tải
data/work/         kết quả trung gian, danh sách cần rà
data/packs/        gói dữ liệu đã kiểm định
pipeline/          script tách, soạn, kiểm định
app/               mã nguồn PWA
tests/
```

### 4.1 Lưu trữ và đồng bộ iPhone – Mac

- Mỗi lần trả lời là một bản ghi **chỉ thêm, không sửa** trong `reviews`. Trạng thái ôn được tính lại từ nhật ký này.
- Bản đầu: nút **Sao lưu** xuất file JSON qua menu chia sẻ của iOS để lưu vào iCloud Drive. Máy kia bấm **Nhập**, app gộp theo `id` nên không mất hoặc trùng dữ liệu.
- Nhắc sao lưu mỗi 7 ngày. Gọi `navigator.storage.persist()` khi mở app nhưng không coi đó là bảo đảm.
- Chạy trong tab Safari trên iPhone thì hiện hướng dẫn thêm vào màn hình chính **trước khi** bắt đầu học, vì dữ liệu có thể không đi theo sang app đã cài.
- Đồng bộ tự động để giai đoạn sau, chỉ làm nếu việc nhập/xuất thực sự gây phiền.

### 4.2 Mô hình dữ liệu

```ts
type Question = {
  id: string;              // "csgt-2025:301"
  number: number;
  chapter: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
  images: string[];
  options: { key: number; text: string }[];
  correct: number;
  critical: boolean;
  topics: string[];
  confusionGroup?: string;
  examOnly: boolean;       // chủ yếu để thi, ít dùng khi lái số tự động
  shuffle: boolean;
  explanation?: Explanation;
  sourcePage: number;
};

type Explanation = {
  why: string;
  trap?: string;
  realDriving?: string;
  citations: { docId: string; article: string; quote: string }[];
  status: "verified" | "needs_review";
};

type Review = {
  id: string;              // UUID
  questionId: string;
  packId: string;
  at: string;              // ISO 8601
  chosen: number | null;   // null = "Không biết"
  correct: boolean;
  confidence: "sure" | "guess" | null;
  ms: number;
  mode: "daily" | "exam" | "drill";
  deviceId: string;
};

type ExamConfig = {
  id: string;
  validFrom: string;
  validTo?: string;
  total: number;
  minutes: number;
  pass: number;
  criticalFail: boolean;
  distribution: Record<string, number>;
  distributionOfficial: boolean;
};
```

Quy đổi sang FSRS: sai hoặc "Không biết" → Again; đúng nhưng đoán → Hard; đúng và chắc → Good. Không dùng Easy. Mức nhớ mục tiêu 0,92. Câu trả lời trong thi thử: sai → Again, đúng → Good.

### 4.3 Khi có bộ câu hỏi mới

1. Tạo gói mới, không ghi đè gói cũ.
2. So khớp câu cũ/mới theo nội dung, đáp án và hình.
3. Giống hoàn toàn: giữ tiến độ. Có thay đổi: đánh dấu học lại. Câu mới: đưa vào hàng chờ.
4. Hiện báo cáo thay đổi trước khi chuyển gói.

## 5. Quy trình dữ liệu (phần rủi ro nhất)

### 5.1 Nguồn

- **Bộ 600 câu:** ưu tiên bản của Cục CSGT. Bản đăng lại đã tìm thấy: `https://taplai.app/tai-lieu/bo-600-cau-hoi-sat-hach-lai-xe-cuc-csgt.pdf`. Trang này mô tả file dài 188 trang, có hình, đáp án đúng được gạch chân. File chưa được mở kiểm tra khi viết thiết kế.
- **Công văn 2262:** `https://cdn.thuvienphapluat.vn/uploads/khoinghiep/2025/05/14/huong-dan-so-2262-csgt-p5.pdf`
- **Văn bản luật để giải thích:**
  - Luật Trật tự, an toàn giao thông đường bộ 36/2024/QH15, gồm sửa đổi tại Luật 118/2025/QH15
  - Nghị định 168/2024/NĐ-CP, gồm sửa đổi tại Nghị định 238/2026/NĐ-CP
  - QCVN 41:2024/BGTVT về báo hiệu đường bộ
  - Quy định hiện hành về tốc độ và khoảng cách an toàn
  - Bộ luật Hình sự, các tội xâm phạm an toàn giao thông đường bộ
  - Thông tư 108/2026/TT-BCA

Trước khi soạn, phải kiểm tra từng văn bản còn hiệu lực và đã gồm sửa đổi mới nhất. Ghi ngày kiểm tra vào `data/raw/SOURCES.md`.

### 5.2 Tách câu hỏi

1. Dùng PyMuPDF lấy chữ kèm tọa độ, hình và nét vẽ.
2. Tìm đáp án đúng bằng cách khớp nét gạch chân với tọa độ dòng đáp án.
3. Kết xuất từng trang thành ảnh. Claude Code đọc ảnh và xác định lại đáp án **mà không xem kết quả bước 2**.
4. Hai kết quả lệch nhau thì đưa vào `needs_review.json`. Không tự chọn.

**Kiểm tra tự động, sai một mục là dừng:**
- Đủ câu 1–600, không trùng; số câu từng chương khớp bảng ở mục 2
- Mỗi câu có từ 2 đáp án và đúng một đáp án đúng
- Đủ 60 câu mất an toàn, khớp danh sách
- Không có file hình thiếu hoặc không được dùng
- Câu có nhắc "biển", "hình", "sa hình" mà không có ảnh thì đưa vào danh sách rà

**Rà bằng mắt:** tạo trang HTML đặt ảnh PDF gốc cạnh câu đã tách. Người dùng rà toàn bộ câu lệch, cộng 30 câu ngẫu nhiên từ chương V và VI. Nếu 30 câu này có từ một lỗi trở lên, rà toàn bộ hai chương.

### 5.3 Soạn giải thích

- Đáp án chính thức là cố định. AI không được sửa.
- `quote` phải là đoạn nguyên văn có trong văn bản đã tải. Script kiểm tra bằng so khớp chuỗi sau khi chuẩn hóa khoảng trắng.
- Không tìm được căn cứ: để `needs_review`, app hiện "Chưa xác minh". Không bịa điều luật.
- Câu kỹ thuật, đạo đức, cấu tạo có thể không có điều luật: ghi "Kiến thức kỹ thuật" thay vì gán căn cứ gượng ép.
- Câu sa hình: một lượt AI giải mà không thấy đáp án, rồi so với đáp án chính thức. Lệch thì đưa vào danh sách rà.
- Nếu luật hiện hành có vẻ mâu thuẫn với đáp án: giữ đáp án để thi, hiện cảnh báo và nêu cả hai.
- Soạn theo lô 20 câu, theo thứ tự học ở mục 3.2, để dùng được sớm.

## 6. Giao diện

- Thiết kế cho iPhone trước, dùng được một tay, nút đáp án cao tối thiểu 48 px.
- Chữ câu hỏi từ 18 px. Có chế độ sáng/tối. Hình biển báo và sa hình luôn đặt trên nền trắng.
- Đúng/sai thể hiện bằng cả màu, biểu tượng và chữ.
- Trên Mac: phím 1–4 chọn đáp án, Enter sang câu tiếp, 0 là "Không biết".
- Bốn tab: **Hôm nay**, **Luyện**, **Thi thử**, **Tiến độ**.
- Không dùng chuỗi ngày học, điểm thưởng hay thông báo gây áp lực.
- Lưu ý hiển thị một lần khi cài: không dùng app trong lúc lái xe.

## 7. Các giai đoạn và điều kiện nghiệm thu

**Giai đoạn 0 – Thử dữ liệu.** Tách 40 câu, gồm 10 câu chữ, 15 câu biển báo, 15 câu sa hình.
- Đạt khi: 40/40 câu đúng nội dung, hình và đáp án so với PDF.
- Không đạt: chuyển sang đọc ảnh trang là chính, rồi thử lại. **Dừng để người dùng xác nhận.**

**Giai đoạn 1 – Đủ 600 câu.**
- Đạt khi: qua mọi kiểm tra ở mục 5.2 và người dùng đã rà xong danh sách. **Dừng để người dùng xác nhận.**

**Giai đoạn 2 – App học được hằng ngày.** Phiên học, FSRS, offline, sao lưu/nhập.
- Đạt khi: học trọn một phiên trên iPhone ở chế độ máy bay; đóng mở lại không mất dữ liệu; gộp file từ hai máy không mất hoặc trùng bản ghi.
- Bắt đầu học từ đây, giải thích bổ sung dần.

**Giai đoạn 3 – Giải thích và nhóm dễ nhầm.**
- Đạt khi: 100% trích dẫn qua kiểm tra so khớp; câu chưa đạt đều hiện "Chưa xác minh".

**Giai đoạn 4 – Thi thử, tiến độ, thẻ luật và hậu quả.**
- Đạt khi: đề sinh đúng cấu hình, không trùng câu; hết giờ tự nộp; đồng hồ vẫn đúng khi app xuống nền; 44/50 là trượt, 45/50 là đậu.

**Giai đoạn 5 – Cập nhật quy định.** Làm khi Cục CSGT công bố bộ câu hỏi hoặc phân bổ mới.

## 8. Kiểm thử tối thiểu

- Unit: quy đổi FSRS, giới hạn thời gian phiên, chia câu tồn, sinh đề, chấm điểm, gộp nhật ký, chuyển gói dữ liệu.
- E2E (Playwright, có WebKit): học một phiên, thi thử hết giờ, sao lưu rồi nhập vào hồ sơ trống.
- Thử tay trên iPhone thật: cài vào màn hình chính, offline, phóng to hình, chia sẻ file.

## 9. Rủi ro

| Rủi ro | Cách xử lý |
|---|---|
| Bộ câu hỏi mới ra trước ngày thi | Dữ liệu tách khỏi app, chuyển gói giữ tiến độ |
| Ghép sai hình hoặc đáp án | Hai cách nhận dạng độc lập và rà bằng mắt |
| Giải thích sai luật | Trích nguyên văn có kiểm tra, gắn nhãn chưa xác minh |
| Mất tiến độ trên iPhone | Sao lưu định kỳ ra iCloud Drive |
| Làm app lâu hơn học | Học ngay sau Giai đoạn 2, không thêm tính năng ngoài phạm vi |

## 10. Lệnh bắt đầu cho Claude Code

```
Đọc kỹ file thiet-ke-app-hoc-lai-xe.md. Chỉ làm Giai đoạn 0.
Tải hai PDF ở mục 5.1 và ghi nguồn, SHA-256 vào data/raw/SOURCES.md.
Nếu không tải được, dừng lại và yêu cầu tôi đặt file vào data/raw/.
Tách 40 câu mẫu theo mục 5.2 và tạo trang HTML so sánh với ảnh PDF gốc.
Không đoán đáp án. Câu nào không chắc thì đưa vào needs_review.json.
Báo kết quả so với điều kiện nghiệm thu, rồi dừng chờ tôi xác nhận.
```
