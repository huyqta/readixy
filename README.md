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

## Kết nối dữ liệu thật (R2 + D1)

1. Đối chiếu định dạng sách trên R2 và schema bảng D1 với `packages/content-schema` và `apps/web/lib/server/content-source.ts`
   (hằng số `R2_BOOK_PREFIX`, `CATALOG_SQL`, `DICT_SQL`, hàm `mapCatalogRow`, `mapDictRow`). Chỉ cần sửa ở đó.
2. Điền tên bucket / database thật vào `apps/web/wrangler.jsonc`, đổi `CONTENT_SOURCE` thành `"cloudflare"`.
3. `pnpm --filter @readixy/web cf:preview` để chạy thử trên workerd, `cf:deploy` để deploy.
