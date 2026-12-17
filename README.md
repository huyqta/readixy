# Readixy

Web app / PWA đọc sách song ngữ Anh–Việt để học tiếng Anh tự nhiên: đọc song song hoặc chạm xem bản dịch, chạm từ để tra nghĩa, lưu thẻ và ôn tập bằng FSRS, từ đã học được tô sáng khi gặp lại (Memory Highlight).

Thiết kế & quyết định: [`readixy_docs/docs/final_solution_vn.md`](readixy_docs/docs/final_solution_vn.md).

## Cấu trúc

```
apps/web/                 Next.js 16 (App Router) — deploy lên Cloudflare Workers qua OpenNext
  app/                    trang (thư viện, đọc, ôn tập) + API route (/api/catalog, /api/books, /api/dict)
  components/             reader/ (3 chế độ đọc, popup tra từ, cài đặt), library/, review/
  lib/                    logic thuần: lemmatize, tokenize, FSRS, Dexie (IndexedDB), settings, vocab
  lib/server/             content-source.ts — adapter DUY NHẤT tới kho nội dung (mẫu hoặc R2 + D1)
  e2e/                    Playwright (desktop + mobile)
packages/content-schema/  Zod schema: manifest/chapter sách + từ điển (hợp đồng với pipeline dịch)
scripts/                  build-samples.ts (sinh dữ liệu mẫu), validate-content.ts (kiểm tra dữ liệu)
samples/                  2 sách mẫu + từ điển mẫu 92 mục, dùng cho dev/test
```

## Chạy local

```bash
pnpm install
pnpm dev                    # http://localhost:3000 — dùng dữ liệu mẫu (CONTENT_SOURCE=sample)
pnpm test                   # unit test (Vitest)
pnpm typecheck
pnpm validate:content       # kiểm tra samples/ theo schema; truyền đường dẫn khác: pnpm tsx scripts/validate-content.ts <dir>
pnpm --filter @readixy/web build && pnpm --filter @readixy/web e2e   # E2E
```

Nếu Playwright báo thiếu trình duyệt mà máy đã có sẵn Chromium: `PW_CHROMIUM_PATH=/đường/dẫn/chrome pnpm --filter @readixy/web e2e`.

## Chuyển đổi output pipeline dịch → sách song ngữ

```bash
pnpm convert:pipeline <translated_chapters_json> --out out/bilingual   # tạo <book_id>/manifest.json + chapters/
pnpm validate:content out/bilingual --strict                             # kiểm tra căn đoạn EN–VI
cd apps/web && CONTENT_SOURCE=dir CONTENT_DIR=../../out/bilingual pnpm dev  # xem trước
```

Hàng loạt, thẳng trên R2 (output pipeline nằm trên R2; khoá API R2 chỉ ở máy bạn):

```bash
R2_ACCOUNT_ID=… R2_ACCESS_KEY_ID=… R2_SECRET_ACCESS_KEY=… R2_BUCKET=… pnpm convert:r2 --dry-run   # xem trước
R2_ACCOUNT_ID=… R2_ACCESS_KEY_ID=… R2_SECRET_ACCESS_KEY=… R2_BUCKET=… pnpm convert:r2
wrangler d1 execute learnixy-reader --remote --file out/r2-convert/bilingual_keys.sql
```

Chi tiết: [readixy_docs/docs/bilingual_export_spec_vn.md](readixy_docs/docs/bilingual_export_spec_vn.md) mục 0.
Bảo vệ nội dung khỏi bị cào + việc cần làm trên Cloudflare: [readixy_docs/docs/content_protection_vn.md](readixy_docs/docs/content_protection_vn.md).

## Ghép EPUB gốc + EPUB bản dịch → sách song ngữ (không dùng AI)

Cho sách chỉ còn EPUB tiếng Việt (không có JSON pipeline). Cần EPUB gốc từ Gutenberg cùng ID
(`https://www.gutenberg.org/cache/epub/<ID>/pg<ID>-images.epub`).

```bash
pnpm align:epubs --en <thư mục EPUB gốc> --vi <thư mục EPUB bản dịch> --out out/aligned [--only 1,13]
```

- Ghép theo tên file `pg<ID>...epub` ở hai thư mục.
- Căn chỉnh cả cuốn bằng Gale–Church + neo (tên riêng/số được giữ nguyên trong bản dịch).
  Chịu được chương bị gộp, đoạn bị tách/gộp, mục lục và lời giới thiệu thêm vào (`scripts/lib/block-align.ts`).
- Chia lại theo chương của bản gốc. Xuất `out/aligned/bilingual/<ID>/` cùng định dạng `convert:r2`.
- `report.md` chấm từng cuốn:
  - `ok`: tự động bật;
  - `review`: nên xem nhanh;
  - `fail`: không xuất, giữ dạng chỉ tiếng Việt.

  Ngưỡng chấm nằm ở `THRESHOLDS` trong `scripts/lib/epub-pair-book.ts`.
- Bản gốc không phải tiếng Anh (`dc:language` ≠ en, vd. sách dịch từ tiếng Pháp) → `fail` kèm lý do.
- Thơ/kịch thơ mà bản gốc dồn cả khúc vào một khối (≥ 30 dòng) còn bản dịch chia khổ → tự chuyển sang
  căn theo dòng rồi gom lại theo khổ của bản dịch.
- Xem thử local: `CONTENT_SOURCE=dir CONTENT_DIR=out/aligned/bilingual pnpm dev`.

## Chuyển một database D1 sang account khác

```bash
pnpm d1:move --from <account id nguồn> --to <account id đích> --check   # chỉ kiểm tra đăng nhập + đếm dòng
pnpm d1:move --from <account id nguồn> --to <account id đích>           # export → tạo → import → so số dòng
```

Mỗi account đăng nhập một lần vào một auth profile riêng của wrangler (trình duyệt tự mở). Script không xoá
hay sửa database nguồn, không ghi đè database đích đã có dữ liệu, và xong thì tự điền `database_id` mới vào
`apps/web/wrangler.jsonc`. Mặc định chuyển `vocabulary`; database khác thì thêm `--db <tên>`.
Chỉ chuyển một số bảng: `--tables vocabulary_oxford` (Readixy chỉ cần bảng từ điển).
Chép thêm bảng chưa có vào database đích đã có dữ liệu: `--add --tables <các bảng mới>`.

## Kết nối dữ liệu thật (R2 + D1)

Nguồn `cloudflare` (`apps/web/lib/server/cloudflare-source.ts`) đọc:
- **D1 `learnixy-reader`** (binding `CATALOG_DB`): bảng `books` + `book_metadata`
- **R2** (binding `BOOKS`): file EPUB + file index (offset từng entry) → đọc từng chương bằng range request
- **D1 `vocabulary`** (binding `DICT_DB`): bảng `vocabulary_oxford`

Các bước:
1. Điền tên bucket và `database_id` vào `apps/web/wrangler.jsonc`, đổi `CONTENT_SOURCE` thành `"cloudflare"`.
2. Kiểm tra `INDEX_KEY_CANDIDATES` (key của file index trên R2) trong `cloudflare-source.ts`.
3. `pnpm --filter @readixy/web cf:preview` để chạy thử trên workerd, `cf:deploy` để deploy.

Xuất dữ liệu song ngữ từ pipeline (phương án A1): `readixy_docs/docs/bilingual_export_spec_vn.md`.
Chạy `pnpm tsx scripts/export-json-schema.ts` sau khi sửa schema để cập nhật `packages/content-schema/json-schema/`.

Các giả định còn mở: `readixy_docs/docs/final_solution_vn.md`, mục 11.
