# Ghép EPUB gốc + bản dịch (không dùng AI): lô 100 cuốn

Lô 100 cuốn chọn ngẫu nhiên trên Drive, chia đều ba kiểu tên file: `*_en_vi.epub` (34 cuốn),
`*_vi.epub` (33 cuốn) và kiểu mới `pg<ID>_<Ten_Sach>.epub` (33 cuốn). Bản gốc lấy từ Gutenberg
cùng ID. Chạy lại cả lô 10 cuốn đầu để chắc không làm hỏng kết quả cũ.

## Kết quả

| | Lần chạy đầu | Sau khi sửa |
|---|---|---|
| ok | 64 | **75** |
| review | 34 | **11** |
| fail | 2 | **14** (đều là bản gốc tiếng Pháp) |

Tính riêng 86 cuốn có bản gốc tiếng Anh: **75 ok (87%) · 11 review · 0 fail**.
Theo kiểu file: `en_vi` 29 ok / 5 review; `vi` 15 ok / 4 review; kiểu mới 31 ok / 2 review.
Lô 10 cuốn cũ: 5 ok · 4 review · 1 fail (pg21 lên ok; không cuốn nào xuống hạng).
Tốc độ: khoảng 3 giây một cuốn, nên 1.000 cuốn mất chừng 50 phút trên một máy.

Kiểm tra thủ công 40 cặp đoạn ngẫu nhiên trong 20 cuốn "ok": 40/40 đúng nghĩa.

## 14 cuốn bản gốc tiếng Pháp

Ví dụ: Ba người lính ngự lâm (13951), Bá tước Monte Cristo (17991, 17992), Nana (5250),
Hai vạn dặm dưới đáy biển (5097), Những người khốn khổ tập 4 (17518). Với các ID này, Gutenberg
lưu bản tiếng Pháp, và bản dịch tiếng Việt cũng dịch từ bản tiếng Pháp.

Lần chạy đầu, 10/14 cuốn được chấm "ok" vì độ dài đoạn Pháp–Việt vẫn tương quan. Kết quả đó **sai mục
đích**: sách được ghi `languages: ["en","vi"]` nhưng nội dung lại là Pháp–Việt. Giờ công cụ đọc
`dc:language` của EPUB gốc và trả `fail` với lý do *"bản gốc là tiếng fr"*. Muốn có bản song ngữ Anh–Việt
cho các cuốn này phải ghép với một **bản dịch tiếng Anh** (ID Gutenberg khác). Bản đó và bản Việt do hai
người dịch khác nhau làm từ bản Pháp, nên chưa biết cách chia đoạn có khớp không (phỏng đoán, chưa thử).

## Lỗi gốc đã sửa

1. **Mất chữ nằm thẳng trong `<div>`** (`apps/web/lib/server/epub/xhtml.ts`). Gutenberg để kịch thơ trong
   `<div class="pgmonospaced">` mà không có `<p>`, nên parser bỏ trắng cả vở kịch (pg2587: 29 khối EN so với
   874 khối VI). Giờ chữ như vậy thành một "khối ẩn" giống cách trình duyệt hiển thị. Chữ trong `<td>`
   (mục lục dạng bảng) vẫn bỏ như trước. Bản sửa áp dụng cho cả trình đọc EPUB chỉ có tiếng Việt.
2. **Cả quyển thơ nằm trong một khối** (pg58 Paradise Regained: 12 khối EN, mỗi khối khoảng 500 dòng, so với
   114 khổ VI). Phép gộp tối đa 8 khối không ghép được. Thêm *chế độ thơ*: khi có một khối EN ≥ 30 dòng
   **là thơ** (trung vị độ dài dòng < 52 ký tự; văn xuôi ngắt dòng cứng có trung vị 57–64), bản dịch
   cũng giữ dòng thơ, và khổ EN dài gấp ≥ 2 lần khổ VI, thì cả hai bên được tách thành từng dòng để căn,
   rồi gom lại theo khổ hoặc lượt thoại của bản dịch. Số dòng in lề phải ("… bounds, 270") được bỏ.
   pg58, pg2587 và Baudelaire (47032) chuyển từ fail lên ok/review. Bhagavad Gita (2388) có cách chia khổ
   hai bên đã khớp nên vẫn căn theo khối.
3. **Chữ "The" đầu đoạn bị coi là tên riêng** (`checkAlignment`). Chỉ cần bản dịch trích một tựa tiếng Anh
   ("The Jumping Frog") là mọi đoạn mở đầu bằng "The" bị báo lệch. Quy tắc mới: từ viết hoa chỉ là tên
   riêng nếu bản gốc *không bao giờ* viết nó ở dạng thường. Quy tắc này áp dụng cả ở bước căn cấp cuốn
   sách ("the Fox" trong truyện ngụ ngôn Aesop được dịch thành "Cáo").
4. **Xưng hô, tước vị, tháng, quốc tịch bị dịch** ("Madame" → "Công nương", "Dauphin" → "Thái tử",
   "Perry" → "thưa giáo sư"). Có danh sách chung `TRANSLATED_CAPS` (`packages/content-schema`), không
   dùng các từ này làm neo.
5. **"Nghi lệch vị trí" báo nhầm.** Tên riêng nằm ở đoạn VI bên cạnh chỉ là bằng chứng lệch khi đoạn EN
   bên cạnh *không* tự có tên đó. Trước đây, mọi chỗ người dịch đổi "Perry" thành "giáo sư" đều bị đếm.
6. **Dòng ghi công số hoá của Gutenberg** ("Transcribed from the 1896 … edition by David Price",
   "Produced by …") bị bỏ khỏi phần căn đoạn. **Chú thích chèn trong thân sách** (`* …`, `[1] …`,
   `9 (return) [ … ]`) vẫn được căn, vì có người dịch giữ chúng tại chỗ, nhưng không có cặp thì không tính
   là thiếu bản dịch.
7. **Tiêu đề người dịch thêm hoặc bỏ** ("Phần II — Phương Pháp Luận") và **khối không có chữ** (ảnh, "❦")
   không còn bị tính vào "% đoạn không ghép được".
8. **Chương ngắn bị gắn cờ oan.** Trang tên sách hay lời đề tặng (4–7 đoạn) chỉ cần lệch 1–2 cặp đã vượt
   10%. Giờ cần ít nhất 3 cặp lệch trong chương (hoặc 3 cặp lệch liền nhau).

Không đổi ngưỡng số (`THRESHOLDS`). Phần lớn "review" thừa đến từ cách *đo* sai chứ không phải ngưỡng
chặt, nên sửa cách đo. Ngưỡng hiện tại vẫn hợp lý: 40/40 cặp ngẫu nhiên trong nhóm "ok" đều đúng.

## 11 cuốn còn "review"

| Sách | Lý do | Nhận xét |
|---|---|---|
| pg102 | 1/8 chương lệch | Đúng: phần "Conclusion" (3 đoạn) không được dịch |
| pg37736 | 1/21 chương lệch | Đúng: chú thích cuối mục bị ghép nhầm (5–6 đoạn) |
| pg27872 | phủ 96.5%, 7 cặp nghi lệch | 2077 khối EN so với 1419 khối VI; có thể bản dịch rút gọn (chưa xem kỹ) |
| pg73959 | phủ 96.8%, 6.6% không ghép | 1721 khối EN so với 1382 khối VI (chưa xem kỹ) |
| pg2388 | phủ 97.7%, 2 nghi lệch | Bhagavad Gita (chưa xem kỹ) |
| pg2429, pg18569, pg28169 | 1 chương lệch | Trang tên sách hoặc ghi chú sửa lỗi in của Gutenberg không được dịch: vô hại |
| pg12587, pg47032, pg76639 | 1 chương lệch | pg12587: chú thích cuối sách ghép nhầm; hai cuốn kia chưa xem kỹ |

Gợi ý vận hành: bật luôn nhóm "ok". Nhóm "review" vẫn xuất file, nên có thể bật sau khi xem nhanh
chương bị nêu trong `report.md`.
