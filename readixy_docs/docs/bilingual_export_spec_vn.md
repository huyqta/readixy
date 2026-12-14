# Đặc tả xuất dữ liệu song ngữ (Phương án A1)

> Dành cho pipeline dịch sách. Phiên bản định dạng: `schema_version: 1`.
> Nguồn chuẩn của schema: `packages/content-schema/src/book.ts` (Zod). JSON Schema sinh tự động: `packages/content-schema/json-schema/`.

## 0. Cách nhanh nhất: chuyển đổi output hiện có của pipeline (không cần sửa pipeline)

Pipeline dịch hiện tại đã sinh đủ dữ liệu: `translated_chapters_json/pg<ID>_bundle.json` (bản gốc EN theo chương)
và `batch_*.json` (bản dịch VI cùng chương, giữ nguyên cấu trúc khối và class `poem`, `asterism`, `pre`...).
Kiểm tra trên Alice (pg11): 12/12 chương khớp 1–1 từng khối, 0 cảnh báo căn đoạn.

```bash
# 1. chuyển đổi (dừng với exit 1 nếu có chương lệch số khối — không ghi gì cho sách đó)
pnpm convert:pipeline <thư mục translated_chapters_json> --out out/bilingual --title-vi "Alice ở Xứ sở Thần tiên"
# 2. kiểm tra căn đoạn
pnpm validate:content out/bilingual --strict
# 3. xem trước trong app trước khi upload
cd apps/web && CONTENT_SOURCE=dir CONTENT_DIR=../../out/bilingual pnpm dev
# 4. upload out/bilingual/<book_id>/ lên R2 tại bilingual/<book_id>/ rồi chạy câu UPDATE D1 mà script in ra
```

**Hàng loạt trên R2** (`pnpm convert:r2`, xem đầu file `scripts/convert-r2.ts`): quét mọi key `…/pg<ID>_bundle.json`,
lấy các `batch_*.json` cùng thư mục, ghi `bilingual/<ID>/chapters/*` rồi `manifest.json` sau cùng. Chạy lại thì bỏ qua cuốn
đã xong (`--force` để làm lại). Không tự sửa D1: script sinh `out/r2-convert/bilingual_keys.sql`
(`UPDATE books SET bilingual_key = … WHERE gutenberg_en_id = <ID>`) để bạn xem rồi tự chạy. Cuốn lệch chương bị loại,
cuốn nghi lệch đoạn bị giữ lại (`--allow-suspect` để vẫn ghi). Chi tiết từng cuốn nằm ở `out/r2-convert/report.json`.
Dữ liệu đi thẳng R2 ↔ máy chạy script qua API S3 có ký, không cần mở bucket ra internet.

Quy tắc converter: bỏ tiêu đề chương ở đầu bản EN (đã có trong manifest); chương không có bản dịch bị bỏ qua;
chú thích của người dịch (`footnotes`) thành các đoạn `note` chỉ có tiếng Việt ở cuối chương.

## 1. Mục tiêu

Với mỗi sách đã dịch, pipeline xuất thêm **văn bản tiếng Anh và tiếng Việt đã ghép cặp theo từng đoạn**. App dùng các cặp này để:
- đọc song song (2 cột thẳng hàng) và chạm xem bản dịch trên điện thoại;
- chạm vào từ tiếng Anh để tra nghĩa, lấy câu ngữ cảnh cho thẻ từ vựng;
- giữ vị trí đọc và highlight theo `paragraph id`.

Chỉ pipeline biết chính xác đoạn Việt nào được dịch từ đoạn Anh nào. Vì vậy việc ghép cặp phải làm **ngay lúc dịch**, không để app đoán sau.

## 2. Vị trí lưu trên R2 và đánh dấu trên D1

```
bilingual/<book_id>/manifest.json
bilingual/<book_id>/chapters/0.json
bilingual/<book_id>/chapters/1.json
...
```

- `<book_id>` trùng `books.id` trong D1 (ví dụ `11`).
- JSON UTF-8, **không nén** (Cloudflare tự nén khi gửi cho trình duyệt). `Content-Type: application/json`.
- Chạy migration một lần: `apps/web/d1/catalog-migrations/0001_add_bilingual_key.sql`. Migration này thêm cột `books.bilingual_key`.

**Thứ tự đẩy dữ liệu (quan trọng):**
1. Upload toàn bộ `chapters/*.json`.
2. Upload `manifest.json`.
3. Cập nhật D1: `UPDATE books SET bilingual_key = 'bilingual/<book_id>' WHERE id = '<book_id>';`

Khi `bilingual_key` còn `NULL`, hoặc file chưa có trên R2, app tự đọc EPUB bản dịch như hiện tại. Nhờ vậy có thể xuất dần từng sách mà không cần dừng app.

## 3. `manifest.json`

| Trường | Bắt buộc | Mô tả |
| :--- | :--- | :--- |
| `schema_version` | ✔ | Luôn là `1`. |
| `book_id` | ✔ | Trùng tên thư mục và `books.id`. Chỉ gồm `a-z`, `0-9`, `-`. |
| `title` | ✔ | `{ "en": "...", "vi": "..." }`, cần ít nhất một ngôn ngữ. |
| `languages` | ✔ | `["en", "vi"]` cho sách song ngữ. |
| `chapters` | ✔ | Danh sách chương **theo thứ tự đọc**; `index` bắt đầu từ 0 và liên tục. |
| `chapters[].id` | ✔ | ID ổn định của chương. Khuyến nghị dùng `s<vị trí trong spine EPUB>`, ví dụ `s2`. |
| `chapters[].title` | ✔ | `{ "en": "Down the Rabbit-Hole", "vi": "Xuống hang Thỏ" }`. |
| `chapters[].path` | ✔ | Đường dẫn tương đối, ví dụ `chapters/0.json`. |
| `chapters[].word_count` |  | Số từ tiếng Anh của chương. |
| `author`, `summary`, `gutenberg_id`, `cefr_level`, `categories`, `word_count`, `translation` |  | Thiếu `author`/`summary` thì app lấy từ D1. |

Không đưa trang bìa và trang mục lục vào `chapters`.

## 4. `chapters/<index>.json`

```json
{
  "schema_version": 1,
  "book_id": "11",
  "index": 1,
  "paragraphs": [
    {
      "id": "s2p1",
      "type": "text",
      "en": "Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do: once or twice she had peeped into the book her sister was reading, but it had no pictures or conversations in it, “and what is the use of a book,” thought Alice “without pictures or conversations?”",
      "vi": "Alice bắt đầu cảm thấy chán ngắt khi cứ phải ngồi bên chị gái trên bờ sông mà chẳng có việc gì để làm: ..."
    },
    { "id": "s2p2", "type": "separator" },
    { "id": "s2p40", "type": "note", "vi": "[1] Nguyên văn là “The Antipathies” — Alice đọc nhầm từ “Antipodes”..." }
  ]
}
```

| Trường của đoạn | Bắt buộc | Mô tả |
| :--- | :--- | :--- |
| `id` | ✔ | Duy nhất trong chương và **ổn định qua các lần xuất lại** (highlight và vị trí đọc của người dùng neo vào đây). Không đánh số lại khi sửa bản dịch. |
| `type` |  | `text` (mặc định), `heading`, `quote`, `poem`, `note`, `separator`, `image`. |
| `en` | ✔ với đoạn nội dung | Văn bản tiếng Anh thuần (không HTML). |
| `vi` | ✔ với đoạn nội dung | Bản dịch thuần (không HTML). |
| `sentences` |  | Offset câu `[[start, end), ...]` cho `en`/`vi`. Có thể bỏ, app tự tính. |

## 5. Quy tắc ghép cặp

1. **Một cặp là đơn vị nhỏ nhất mà nghĩa tương ứng nhau.** Thông thường 1 đoạn Anh ứng với 1 đoạn Việt.
2. **Bản dịch gộp hoặc tách đoạn:** gộp phía nhiều đoạn hơn vào một cặp, nối các đoạn bằng `\n`. App giữ nguyên dấu xuống dòng khi hiển thị.
   - 2 đoạn Anh → 1 đoạn Việt: `{"en": "Đoạn A1\nĐoạn A2", "vi": "Đoạn V1"}`
3. **Chú thích của người dịch** (chỉ có tiếng Việt): `type: "note"`, chỉ có `vi`, đặt cuối chương.
4. **Dấu ngắt cảnh** (`* * *`): `type: "separator"`, không có văn bản.
5. **Tiêu đề trong chương** (không phải tên chương): `type: "heading"`. Không lặp lại tên chương ở đoạn đầu tiên.
6. **Thơ và bài hát:** `type: "poem"`, xuống dòng giữ bằng `\n`.
7. **Văn bản thuần:** bỏ thẻ HTML, giải mã entity (`&#160;` → khoảng trắng). Số chú thích viết dạng `¹ ²` hoặc `[1]`.

## 6. Kiểm tra trước khi upload

```bash
# Kiểm tra schema + phát hiện cặp nghi lệch (thư mục có thể chứa 1 hoặc nhiều sách)
pnpm validate:content ./out/bilingual            # in cảnh báo, chỉ fail khi sai schema
pnpm validate:content ./out/bilingual --strict   # fail cả khi có cảnh báo căn đoạn (dùng trong CI)
```

Validator dùng hai tín hiệu để phát hiện cặp nghi lệch:
- **Tỉ lệ độ dài VI/EN:** bất thường khi nằm ngoài khoảng 0,5–2,5.
- **"Mỏ neo":** tên riêng hoặc con số giữ nguyên khi dịch (Alice, Dinah, 1865) có mặt trong bản Việt của chương nhưng lại vắng trong đúng đoạn tương ứng.

Một chương bị đánh dấu **NGHI LỆCH** khi hơn 10% số cặp bất thường hoặc có từ 3 cặp bất thường liền nhau. Validator là **lưới an toàn**: nó không bắt được mọi trường hợp lệch, ví dụ hai đoạn liền kề có độ dài gần nhau và không chứa tên riêng nào.

Pipeline viết bằng Python có thể kiểm tra schema bằng JSON Schema:

```python
import json, jsonschema
schema = json.load(open("packages/content-schema/json-schema/chapter.schema.json"))
jsonschema.validate(json.load(open("out/bilingual/11/chapters/1.json")), schema)
```

JSON Schema không biểu diễn được các ràng buộc chéo (id trùng, offset câu, `index` liên tục), nên vẫn cần chạy `validate:content` trước khi upload.

## 7. Ước tính dung lượng

Khoảng 0,8 MB/cuốn (chưa nén) × 40.000 cuốn ≈ 32 GB, tức khoảng $0,5/tháng trên R2. Không mất phí băng thông tải ra.
