# Thử nghiệm ghép EPUB gốc + EPUB bản dịch (không dùng AI): 10 cuốn đầu

Ngày chạy: 2026-12-14. Mẫu thử là 10 cuốn có ID nhỏ nhất trên Drive. Bản dịch lấy từ `GUTENBERG/…/pg<ID>_*_en_vi.epub`; tên file có `en_vi` nhưng nội dung chỉ có tiếng Việt. Bản gốc là `pg<ID>-images.epub` tải từ gutenberg.org.

Lệnh chạy: `pnpm align:epubs --en <EN> --vi <VI> --out out/aligned`

## Kết quả

| Sách | Kết quả | Khối EN/VI | Ghép 1-1 | Gộp/tách | Không cặp | Phủ EN | Neo khớp | Nghi lệch | Chương | Lý do |
|---|---|---|---|---|---|---|---|---|---|---|
| pg1 | fail | 63/51 | 14 | 16 | 2 | 100.0% | 50.0% | 1 |  | 3.1% cặp nghi lệch vị trí; 6.3% đoạn không ghép được |
| pg13 | review | 172/183 | 165 | 7 | 3 | 100.0% | 97.7% | 1 | 12 | 1 cặp nghi lệch vị trí |
| pg15 | review | 2792/2727 | 2555 | 80 | 116 | 99.2% | 93.6% | 3 | 139 | 5/139 chương có dấu hiệu lệch (checkAlignment) |
| pg20 | ok | 395/397 | 393 | 2 | 0 | 100.0% | 87.5% | 0 | 11 |  |
| pg21 | review | 797/794 | 791 | 2 | 2 | 100.0% | 79.8% | 0 | 318 | tên riêng/số chỉ khớp 79.8% |
| pg24 | ok | 875/908 | 873 | 2 | 30 | 100.0% | 100.0% | 0 | 33 |  |
| pg27 | ok | 3479/3522 | 3452 | 24 | 24 | 100.0% | 99.4% | 0 | 58 |  |
| pg28 | review | 346/507 | 261 | 76 | 20 | 93.7% | 85.7% | 1 | 87 | 93.7% nội dung gốc có bản dịch; 5.6% đoạn không ghép được |
| pg31 | review | 1292/1289 | 1270 | 6 | 18 | 99.7% | 97.1% | 0 | 9 | 2/9 chương có dấu hiệu lệch (checkAlignment) |
| pg32 | ok | 1401/1401 | 1397 | 2 | 1 | 100.0% | 97.8% | 1 | 13 |  |

## Kiểm tra thủ công

- Lấy ngẫu nhiên 26 cặp ở phần thân sách của các cuốn. Cả 26 cặp đều đúng nghĩa, gồm cả thơ (Paradise Lost), kịch (Sophocles) và truyện ngụ ngôn có tên đã Việt hóa ("Mouse" thành "Chuột").
- Lỗi thật chỉ nằm ở **phần đầu sách**:
  - trang tên sách (pg13);
  - phần "Extracts" của Moby Dick: người dịch bỏ hoặc đảo vài câu trích, nên khoảng 5 đoạn bị lệch.
- **pg1 (Tuyên ngôn Độc lập) bị loại**. Bản EN chủ yếu là ghi chú của Project Gutenberg mà người dịch không dịch. Đây là trường hợp đặc biệt, và bộ chấm điểm đã bắt được.

## Vì sao một số cuốn ở mức "review"

Các cuốn này được chấm "review", nhưng xem tay thì không có lỗi ghép thật:

- **pg21**: tỷ lệ khớp neo thấp vì tên con vật đã được dịch.
- **pg31**: Gutenberg gốc ghi sai tên người nói ("OEDIPUS." cho câu của Ismene), và người dịch đã sửa lại.
- **pg28**: người dịch thêm tên từng truyện ngụ ngôn mà bản EN không có.

Ngưỡng chấm (`THRESHOLDS`) đang để chặt. Nên chạy thêm khoảng 100 cuốn rồi mới nới ngưỡng.

## Lỗi parser đã sửa trong quá trình thử (ảnh hưởng mọi converter)

- **Thơ bị mất.** Thơ dạng `<div class="poetry"><div class="stanza">` của Gutenberg trước đây bị bỏ mất; giờ đọc thành khối `poem`.
- **Báo động nhầm với tên viết HOA.** `checkAlignment` báo nhầm khi tên viết HOA toàn bộ (OEDIPUS) gặp cách viết thường (Oedipus) trong bản dịch. Cách sửa không làm phát sinh trùng nhầm giữa từ đầu dòng thơ ("Then", "May") và từ tiếng Việt.
