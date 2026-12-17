# Readixy — Final Solution (bản để review & phê duyệt)

> Ngày: 14/12/2026 · Trạng thái: **Đã duyệt — đang implement M0–M2** (xem mục 10) · Nguồn: 4 tài liệu trong `readixy_docs/docs/`
> Ký hiệu: **[Sự thật]** = có trong tài liệu gốc · **[Đề xuất]** = ý kiến của tôi · **[Giả định]** = cần bạn xác nhận

---

## 1. Tóm tắt phân tích yêu cầu

### 1.1. Tài liệu gốc nói gì
| File | Vai trò |
| :--- | :--- |
| `readest_features.md`, `bookxie_features.md` | Tài liệu tham khảo: liệt kê tính năng & stack của 2 app đối thủ. |
| `summary_readest_vs_bookxie.md` | So sánh, chọn "killer feature", chia 3 tầng ưu tiên. |
| `hybrid_reader_blueprint_vn.md` | **Tài liệu yêu cầu chính**: định vị thị trường VN, kiến trúc, 7 module, schema DB, lộ trình 3 giai đoạn. |

### 1.2. Định vị sản phẩm (rút ra)
**Readixy = Web App/PWA đọc sách song ngữ Anh–Việt để học tiếng Anh tự nhiên ("Read-to-Learn")**, nội dung mồi là kho Project Gutenberg (public domain) + bản dịch Việt riêng; vòng lặp giữ chân:

```
Đọc song ngữ → Chạm từ → Nghĩa Anh–Việt tức thì → "Học từ này" → AI làm giàu thẻ (Memory Hook)
      ↑                                                                    ↓
Memory Highlight (từ đã thuộc phát sáng khi gặp lại)  ←  Ôn tập FSRS hằng ngày
```

### 1.3. Mục tiêu
| # | Mục tiêu | Chỉ số đề xuất để đo **[Đề xuất]** |
| :--- | :--- | :--- |
| G1 | Trải nghiệm đọc song ngữ mượt trên Mobile & Desktop | Mở chương < 300 ms (p75, 4G); LCP < 2.5 s |
| G2 | Vòng lặp học từ khép kín, không cần Anki | ≥ 30% user đọc > 1 chương có lưu ≥ 1 thẻ; ≥ 25% quay lại ôn trong D7 |
| G3 | Chi phí vận hành cực thấp | AI ≤ ~$0.0002/thẻ nhờ cache; hạ tầng ≈ $0 ở < 10k MAU |
| G4 | Thu tiền được ở VN | Thanh toán VietQR tự động đối soát; giá 49k/tháng – 349k/năm |
| G5 | An toàn pháp lý | Chỉ nội dung public domain + bản dịch sở hữu; không forum/DM |

### 1.4. Ngoài phạm vi (đồng ý với tài liệu gốc)
MOBI/AZW3/FB2/CBZ/PDF scan, app native (Tauri/Capacitor), Focus Mode chặn app, Home Widgets, mạng xã hội/forum/DM, tích hợp KOReader/Readwise/Calibre ở giai đoạn đầu.

---

## 2. Các vấn đề tôi phát hiện trong tài liệu gốc & cách xử lý

Đây là phần quan trọng nhất để bạn review — các điểm mâu thuẫn hoặc rủi ro nếu implement đúng nguyên văn.

| # | Vấn đề | Vì sao là vấn đề | Đề xuất xử lý |
| :--- | :--- | :--- | :--- |
| P1 | **Xung đột cử chỉ trên Mobile**: "chạm vào từ → tra nghĩa" và "chạm vào đoạn → hiện bản dịch (Tap-to-Peek)" | Cùng một cú chạm không thể làm cả 2 việc. | Chạm **từ** = tra nghĩa. Peek bằng **nút nhỏ 文/VI ở lề đoạn** hoặc **vuốt ngang trên đoạn**; có thêm chế độ "Hiện tất cả bản dịch" (interlinear). |
| P2 | **Dữ liệu người dùng bị chia giữa D1 và Postgres** (summary nói flashcard trong D1, blueprint nói trong Postgres; AI cache "D1/Postgres") | Hai nguồn sự thật → khó RLS, khó sync. | **Supabase Postgres = mọi dữ liệu của user.** **D1 = dữ liệu dùng chung, chỉ đọc nhiều**: từ điển + AI cache. **R2 = nội dung sách.** |
| P3 | **Bảng `books` trộn sách hệ thống và sách BYOB của user** | Metadata sách cá nhân bị lộ nếu RLS sai; dedup bằng `content_hash` xuyên user làm lộ "ai đang có file gì". | Tách `catalog_books` (công khai) và `user_uploads` (riêng tư, có `owner_id`, dedup **trong phạm vi 1 user**). |
| P4 | **"Tra từ 0 ms"** qua API D1 | Gọi mạng không thể 0 ms (D1 ~20 ms + RTT 50–150 ms ở VN). | Gói **từ điển rút gọn ~20k từ phổ biến** (~2–3 MB gzip) tải 1 lần vào IndexedDB → tra offline thật sự ~0 ms; từ hiếm mới gọi D1. |
| P5 | **Nguồn từ điển "Oxford"** | Oxford có bản quyền, không được nhúng. | Dùng nguồn mở: dữ liệu Wiktionary (kaikki.org, CC BY-SA), từ điển Anh–Việt mã nguồn mở (dự án Hồ Ngọc Đức/FVDP — **cần kiểm tra license**), IPA từ CMUdict/Wiktionary. Ghi attribution. |
| P6 | **FSRS không có trạng thái "Mastered"** | Memory Highlight cần biết từ nào "đã thuộc". | Định nghĩa: `Mastered` = `state = Review` **và** `stability ≥ 21 ngày`; `Learning` = còn lại. Ngưỡng cấu hình được. |
| P7 | **Cache AI theo `(book, chapter, word)`** | Một từ có thể mang nghĩa khác nhau trong cùng chương. | Key = `(book_id, paragraph_id, lemma)`; fallback dùng lại theo `(book_id, lemma)` nếu nghĩa không phụ thuộc câu. |
| P8 | **Rate-limit AI bằng WAF theo `user_id`** | WAF không biết `user_id`/gói cước (nằm trong JWT). | Quota trong ứng dụng: bảng `ai_usage_daily` (Free 10 thẻ/ngày) + WAF chỉ chặn theo IP chống spam. |
| P9 | **Song ngữ là gói Pro, nhưng song ngữ lại là lý do user đến** | Khóa tính năng cốt lõi → tỉ lệ kích hoạt thấp. | **[Cần bạn quyết]** Đề xuất: Free đọc song ngữ **3 chương đầu mỗi sách** (hoặc 2 sách đầy đủ), Pro không giới hạn + trial 7 ngày. |
| P10 | **Schema thiếu bảng** | Không có chỗ lưu profile, gói cước, đơn thanh toán, quota AI, kệ tự tạo. | Bổ sung `profiles`, `shelves`, `subscriptions`, `payment_orders`, `ai_usage_daily` (mục 5). |
| P11 | **Anchor highlight dùng `cfi_range` cho sách hệ thống** | Sách hệ thống là JSON, không có CFI. | Sách hệ thống: `paragraph_id + lang + start_offset + end_offset`. CFI chỉ cho BYOB. |
| P12 | **MVP 4–6 tuần gồm cả thanh toán** | Thanh toán VN cần tài khoản doanh nghiệp/hộ kinh doanh (SePay/Casso, MoMo merchant) — phụ thuộc pháp lý, không phải code. | Code thanh toán ở cuối GĐ1 nhưng **launch có thể bắt đầu với Free + trial**; ước lượng thực tế 8–10 tuần (1 dev). |
| P13 | **Pipeline Gutenberg song ngữ** được nhắc như đã có ("pipeline của bạn") nhưng **không có trong repo** | Không có dữ liệu thì không có sản phẩm. | **[Giả định — cần bạn xác nhận, xem mục 9 câu Q1]** Tôi định nghĩa **định dạng sách chuẩn** (mục 4) + script import; pipeline của bạn chỉ cần xuất đúng định dạng. |
| P14 | **Pháp lý dữ liệu cá nhân** chưa được nhắc | Luật Bảo vệ dữ liệu cá nhân (hiệu lực 01/01/2026 — tôi khá chắc nhưng nên kiểm tra lại) + NĐ 13/2023. | Chính sách quyền riêng tư, nút xóa tài khoản & xuất dữ liệu, không gửi text sách BYOB lên AI nếu user chưa đồng ý. |

---

## 3. Kiến trúc giải pháp

### 3.1. Sơ đồ
```mermaid
flowchart TB
  subgraph Client["PWA — Next.js 16 / React 19"]
    UI["UI: Tailwind v4 + shadcn/ui + Zustand"]
    R["Reader Engine\n(JSON chapter renderer)"]
    F["BYOB Reader (foliate-js) — GĐ2"]
    IDB["IndexedDB (Dexie): sách cache, tiến độ,\nthẻ từ, outbox sync, từ điển rút gọn"]
    FS["ts-fsrs (chạy local)"]
    TTS["TTS Adapter (Web Speech → Neural)"]
  end
  subgraph CF["Cloudflare (OpenNext Worker)"]
    API["Route Handlers: /api/dict /api/ai /api/pay /api/catalog"]
    D1["D1: dictionary, ai_cache"]
    R2["R2: books/<id>/manifest.json, chapters/*.json, covers"]
  end
  subgraph SB["Supabase"]
    AUTH["Auth (Google, Magic link)"]
    PG["Postgres + RLS: dữ liệu người dùng"]
  end
  EXT["Gemini Flash (AI SDK) · SePay/Casso webhook"]
  UI-->R & FS & TTS
  R<-->IDB
  UI-->API
  R-->R2
  API-->D1 & R2 & EXT
  UI<-->AUTH
  IDB<-->|sync outbox|PG
```

### 3.2. Quyết định kiến trúc chính
| Quyết định | Lựa chọn | Trade-off |
| :--- | :--- | :--- |
| Render sách hệ thống | **DOM thuần từ chapter JSON**, cuộn dọc (không phân trang ở MVP) | ✅ Dễ làm Peek/Memory Highlight/TTS highlight, nhanh. ❌ Không có "lật trang" kiểu Kindle → thêm chế độ phân trang CSS columns ở GĐ2 nếu cần. |
| Lưu trữ local | **Local-first**: mọi thao tác ghi vào IndexedDB trước, đẩy lên Supabase qua **outbox** (debounce 5 s / `visibilitychange`) | ✅ Offline, UI tức thì. ❌ Cần xử lý xung đột → dùng *last-write-wins* theo `updated_at` (đủ cho dữ liệu 1 người dùng). |
| Đồng bộ | Pull khi mở app + Supabase Realtime **chỉ cho tiến độ đọc** | Realtime cho mọi bảng là thừa và tốn kết nối. |
| Từ điển | Gói rút gọn trong IndexedDB + D1 fallback (P4) | Tải ban đầu thêm ~2–3 MB (lazy, sau khi user mở sách đầu tiên). |
| Lemmatize | `wink-lemmatizer` phía client | Nhẹ, đủ chính xác cho tiếng Anh; không cần NLP server. |
| AI | Vercel AI SDK `generateObject` + Zod schema, model Gemini Flash qua adapter | Đổi provider (OpenRouter…) không phải sửa UI. |
| Auth trên Edge | `@supabase/ssr`, verify JWT trong route handler | Không cần server riêng. |

### 3.3. Cấu trúc repo đề xuất
```
readixy/
├─ apps/web/                     # Next.js 16 App Router (OpenNext → Cloudflare)
│  ├─ app/(reader)/read/[bookId]/[chapter]/
│  ├─ app/(app)/library | review | stats | settings | pricing
│  ├─ app/api/{dict,ai,catalog,pay}/
│  ├─ features/{reader,dictionary,vocab,library,sync,tts,pay}/
│  └─ lib/{db (dexie), supabase, fsrs, lemmatize}/
├─ packages/book-format/         # Zod schema manifest/chapter + validator (dùng chung web & scripts)
├─ scripts/                      # import sách → R2, build từ điển → D1 + gói rút gọn
├─ supabase/migrations/          # SQL + RLS
├─ d1/migrations/
├─ samples/books/                # 1–2 sách mẫu để dev/test
└─ readixy_docs/docs/
```
Công cụ: pnpm workspaces, TypeScript strict, Vitest (unit), Playwright (e2e), GitHub Actions (lint + test + build).

Phiên bản (kiểm tra npm hôm nay): next 16.5, react 19.3, @opennextjs/cloudflare 1.21, ts-fsrs 6.0, @supabase/supabase-js 2.120, ai 7.1, dexie 4.4, tailwindcss 4.3, zustand 5.1, zod 4.6.

---

## 4. Định dạng sách chuẩn (hợp đồng giữa pipeline và app)

`books/<book_id>/manifest.json`
```json
{
  "schema_version": 1,
  "book_id": "pg-1342",
  "gutenberg_id": 1342,
  "title": { "en": "Pride and Prejudice", "vi": "Kiêu hãnh và Định kiến" },
  "author": "Jane Austen",
  "cefr_level": "B2",
  "categories": ["fiction/classic/romance"],
  "word_count": 122000,
  "translation": { "lang": "vi", "translator": "Readixy", "license": "proprietary" },
  "cover": { "vi": "cover_vi.webp", "en": "cover_en.webp" },
  "chapters": [
    { "index": 0, "id": "ch-001", "title": { "en": "Chapter 1", "vi": "Chương 1" }, "word_count": 850, "path": "chapters/0.json" }
  ]
}
```

`books/<book_id>/chapters/<index>.json`
```json
{
  "schema_version": 1,
  "book_id": "pg-1342",
  "index": 0,
  "paragraphs": [
    {
      "id": "p0001",
      "type": "text",
      "en": "It is a truth universally acknowledged, ...",
      "vi": "Ai cũng biết một chân lý rằng ...",
      "sentences": { "en": [[0, 112]], "vi": [[0, 98]] }
    }
  ]
}
```
- `paragraph.id` **ổn định** giữa các lần xuất bản lại (để highlight/tiến độ không bị lệch).
- `sentences` = offset ký tự từng câu → phục vụ TTS highlight, A-B Repeat, lấy câu ngữ cảnh cho thẻ từ.
- `type`: `text | heading | quote | poem | image`.

---

## 5. Cơ sở dữ liệu (đã chỉnh từ blueprint)

**Supabase Postgres (dữ liệu user, mọi bảng bật RLS `user_id = auth.uid()`)**

| Bảng | Thay đổi so với blueprint |
| :--- | :--- |
| `profiles` | **Mới**: display_name, locale, timezone, daily_goal_minutes, annual_goal_books, reminder settings. |
| `catalog_books` | Thay `books` (chỉ sách hệ thống, đọc công khai, ghi bằng service role). |
| `user_uploads` | **Mới (GĐ2)**: sách BYOB riêng tư, `UNIQUE(owner_id, content_hash)`. |
| `user_library` | Giữ; thêm `updated_at`, `book_ref` trỏ catalog hoặc upload; `shelf_id` thay `shelf_name`. |
| `shelves` | **Mới**: kệ tự tạo. |
| `annotations` | Anchor `paragraph_id, lang, start_offset, end_offset` (sách hệ thống) hoặc `cfi_range` (BYOB); thêm `updated_at`, `deleted_at` (soft delete để sync). |
| `vocab_cards` | Giữ trường FSRS; thêm `updated_at`, `deleted_at`, `paragraph_id`; `UNIQUE(user_id, lemma)`. |
| `review_logs` | **Mới**: log từng lần ôn (để tính tỉ lệ nhớ và tối ưu tham số FSRS sau này). |
| `book_pulses`, `reading_sessions` | Giữ (GĐ2). |
| `subscriptions` | **Mới**: plan, status, current_period_end, trial_ends_at. |
| `payment_orders` | **Mới**: mã đơn (nội dung CK), số tiền, trạng thái, raw webhook. |
| `ai_usage_daily` | **Mới**: `(user_id, date, feature) → count` để chặn quota. |

**Cloudflare D1 (dùng chung)**: `dict_entries(headword, lemma, ipa, pos, senses_vi JSON, freq_rank)`, `ai_cache(key, payload JSON, created_at)`.

SQL đầy đủ sẽ nằm trong `supabase/migrations/` ở bước implement.

---

## 6. Phạm vi & lộ trình (đã cân lại)

### Giai đoạn 1 — MVP "Đọc song ngữ & Nhớ từ" (~8–10 tuần, 1 dev)
| Milestone | Nội dung | Tiêu chí hoàn thành (Definition of Done) |
| :--- | :--- | :--- |
| **M0** Nền móng (1 tuần) | Monorepo, Next.js + OpenNext chạy được trên Worker local (`wrangler dev`), Tailwind/shadcn, CI, `book-format` schema + validator, 2 sách mẫu. | `pnpm test` & `pnpm build` xanh trên CI; validator bắt lỗi JSON sai. |
| **M1** Reader (2 tuần) | Thư viện (lưới bìa, lọc level/thể loại), trang đọc 3 chế độ: Đơn ngữ / Song song (desktop, cuộn đồng bộ theo `paragraph_id`, thanh kéo tỉ lệ cột) / Peek (mobile, P1). Theme (Sáng, Sepia, Tối, AMOLED, Xanh dịu), font, cỡ chữ, giãn dòng; Global vs Per-book. Lưu tiến độ local; preload chương kế; PWA offline cho chương đã đọc. | E2E: mở sách → đổi chế độ → reload vẫn đúng vị trí đoạn; Lighthouse PWA pass. |
| **M2** Từ điển & Thẻ từ (2 tuần) | Script build từ điển → D1 + gói rút gọn; chạm từ → popup (nghĩa Việt, IPA, loại từ, phát âm Web Speech); "Học từ này" → thẻ local; màn hình Ôn tập 4 nút bằng `ts-fsrs`; **Memory Highlight / Word Lens**. | Unit test lemmatize + FSRS mapping; popup < 50 ms với từ có trong gói rút gọn. |
| **M3** Tài khoản & Đồng bộ (1.5 tuần) | Supabase Auth (Google + Magic link), migrations + RLS, outbox sync tiến độ/thẻ/annotation, Realtime tiến độ. Highlight + ghi chú cơ bản. | Test RLS (user A không đọc được dữ liệu user B); đổi thiết bị vẫn tiếp tục đúng đoạn. |
| **M4** AI làm giàu thẻ (1 tuần) | `/api/ai/enrich-card` (nghĩa theo ngữ cảnh, 2 ví dụ, từ liên quan, Memory Hook tiếng Việt), cache D1, quota Free 10/ngày. | Lần gọi thứ 2 cùng key không gọi model (test); vượt quota trả 429. |
| **M5** Gói cước & Thanh toán (1.5 tuần) | Trang Pricing, trial 7 ngày, tạo đơn VietQR (nội dung CK = mã đơn), webhook SePay/Casso có xác thực chữ ký → kích hoạt Pro; paywall theo quyết định P9. | Test webhook giả lập: đúng số tiền → Pro; sai số tiền/trùng → không kích hoạt. |

### Giai đoạn 2 — Viral & Audio (~4–6 tuần)
Quote Card 9:16/1:1 (Canvas), Book Pulse + ảnh chia sẻ, Zero-Spoiler AI (chỉ dùng ngữ cảnh chương ≤ hiện tại), TTS adapter + highlight câu + A-B Repeat + Sleep Timer, Streak/Calendar/thống kê, kệ 3D Spine, BYOB (foliate-js + OPFS), nhắc nhở Web Push.

### Giai đoạn 3 — Hệ sinh thái
OPDS feed, export Anki CSV / Markdown, MoMo, đóng gói app di động.

---

## 7. Rủi ro chính
| Rủi ro | Mức | Giảm thiểu |
| :--- | :--- | :--- |
| Chưa có dữ liệu sách song ngữ đủ chất lượng | **Cao** | Chốt định dạng (mục 4) ngay; MVP launch với 10–20 đầu sách được dịch/hiệu đính kỹ. |
| License từ điển Anh–Việt | Trung bình | Kiểm tra license trước M2; ưu tiên nguồn CC BY-SA, ghi attribution. |
| Đối soát thanh toán cần pháp nhân | Trung bình | Chuẩn bị hộ kinh doanh/tài khoản doanh nghiệp song song với dev. |
| Giới hạn CPU/bundle của Cloudflare Worker (gói Free) | Thấp–TB | Route nặng tối thiểu; nếu cần, dùng gói Workers Paid ($5/tháng). |
| Chi phí AI tăng do lạm dụng | Thấp | Quota + cache + chỉ gọi khi user bấm. |

---

## 8. Kế hoạch implement sau khi bạn duyệt
1. Tạo branch `claude/mvp-foundation`, làm **M0 → M1 → M2** trước (không cần tài khoản bên ngoài: chạy hoàn toàn local với `wrangler dev` + D1/R2 local + dữ liệu mẫu).
2. M3–M5 cần bạn cung cấp: project Supabase, API key Gemini, tài khoản Cloudflare, tài khoản SePay/Casso. Tôi sẽ viết code + test với mock, bạn chỉ cần điền biến môi trường.
3. Sau mỗi milestone: commit, push, tóm tắt kết quả test để bạn review.

---

## 9. Câu hỏi cần bạn quyết định trước khi implement
| # | Câu hỏi | Mặc định nếu bạn không đổi |
| :--- | :--- | :--- |
| **Q1** | Pipeline/dữ liệu Gutenberg song ngữ đã có chưa? Ở đâu, định dạng gì? | Tôi dùng định dạng mục 4 và tạo 2 sách mẫu (bản EN gốc Gutenberg; bản VI cho mẫu chỉ để dev, đánh dấu rõ). |
| Q2 | Paywall song ngữ (P9) | Free: song ngữ 3 chương đầu mỗi sách; Pro: không giới hạn. |
| Q3 | Thứ tự milestone: làm M0–M2 (chạy local, không phụ thuộc dịch vụ ngoài) trước? | Có. |
| Q4 | Tên sản phẩm/miền chính thức là "Readixy"? | Có. |

---

## 10. Quyết định đã chốt (14/12/2026) & thay đổi thiết kế kèm theo

| # | Quyết định của bạn | Ảnh hưởng tới thiết kế |
| :--- | :--- | :--- |
| Q1 | Đã có ~800 sách dịch (mục tiêu 40.000 trong 3 tháng), nội dung trên **R2**, quản lý (catalog) trên **D1**. | **Catalog đọc từ D1 của bạn** — bỏ bảng `catalog_books` khỏi Supabase; Supabase chỉ giữ dữ liệu người dùng và tham chiếu sách bằng `book_id`. Mọi truy cập nội dung đi qua một adapter duy nhất (`apps/web/lib/server/content-source.ts`); khi có định dạng thật chỉ cần sửa ở đó. |
| Q2 | Free đọc song ngữ 3 chương đầu mỗi sách; Pro không giới hạn. | Áp dụng ở M5 (paywall). M0–M2 chưa khóa gì. |
| Q3 | Làm M0 → M1 → M2. Từ điển: **Oxford 5000 (A1–C2) + Merriam-Webster** đã có. | Thay P4/P5: không cần "từ điển rút gọn" tự xây — tải **toàn bộ ~5.000 mục** của bạn vào IndexedDB (nhẹ) để tra offline tức thì; D1 chỉ là dự phòng. Từ ngoài danh sách (tên riêng, từ hiếm) sẽ được AI giải thích ở M4. Cấp CEFR hiển thị ngay trên popup. |
| Q4 | Tên sản phẩm: **Readixy**. | — |

**Lưu ý license (nên kiểm tra, chưa chặn tiến độ):** danh sách Oxford 3000/5000 và API Merriam-Webster đều có điều khoản sử dụng riêng (API MW bản miễn phí dành cho mục đích phi thương mại). Trước khi thu phí, nên xác nhận quyền dùng thương mại hoặc thay bằng nguồn mở cho phần định nghĩa.

### Kết quả M0–M2 (branch `claude/mvp-foundation`)

| Milestone | Đã làm |
| :--- | :--- |
| M0 | Monorepo pnpm; `packages/content-schema` (Zod: manifest, chapter, từ điển + validator); script sinh/kiểm tra dữ liệu; Next.js 16 + Tailwind v4 + cấu hình OpenNext/Wrangler; CI GitHub Actions. |
| M1 | Thư viện (tìm kiếm, lọc CEFR, "Đọc tiếp", % tiến độ); trình đọc 3 chế độ (Song song — 2 cột chung hàng theo `paragraph_id` nên luôn thẳng hàng, kéo tỉ lệ 20–80%; Chạm xem dịch qua nút **VI** ở lề — giải quyết P1; Đơn ngữ Anh/Việt); 5 theme, 4 font có tiếng Việt, cỡ chữ/giãn dòng/độ rộng; cài đặt chung vs. riêng từng sách; lưu & khôi phục vị trí đọc theo đoạn; cache chương trong IndexedDB + tải trước chương kế. |
| M2 | Chạm từ → popup (nghĩa Việt, IPA, CEFR, phát âm, câu ngữ cảnh); lemmatize (`grapes`→`grape`, `hung`→`hang`); "Học từ này" → thẻ FSRS (`ts-fsrs`); trang Ôn tập 4 mức có hiển thị khoảng ôn kế tiếp + phím tắt; Memory Highlight (gạch chân = đang học, nền xanh = đã thuộc khi stability ≥ 21 ngày) + Word Lens (rê chuột xem nghĩa). |

**Chưa làm / còn mở:** service worker để mở app hoàn toàn offline (hiện mới cache dữ liệu chương & từ điển), cử chỉ vuốt để xem bản dịch, đồng bộ Supabase (M3), AI (M4), thanh toán (M5). Bước build Cloudflare (`cf:build`) chưa xác minh được trong môi trường phát triển của tôi (bị hết bộ nhớ); `next build` và toàn bộ test đều đạt.

**Cần từ bạn để nối dữ liệu thật:** 1 file `manifest.json` + 1 file chương mẫu trên R2, schema bảng sách và bảng từ điển trên D1 (hoặc file export của từ điển).

---

## 11. Đối chiếu với dữ liệu thật (14/12/2026)

Nguồn: `sample_manifest_pg11.index.json`, `sample_chapter_pg11.xhtml`, schema D1 `learnixy-reader` và `vocabulary`.

### 11.1. Dữ liệu thực tế khác giả định thế nào

| Hạng mục | Giả định trong thiết kế | Thực tế | Đã xử lý |
| :--- | :--- | :--- | :--- |
| Định dạng sách | `manifest.json` + `chapters/*.json` song ngữ | **EPUB tiếng Việt** trên R2 + file index lưu offset từng entry trong zip | Đọc từng chương bằng **1 range request** theo `localHeaderOffset` rồi giải nén (không tải cả EPUB); parse XHTML → đoạn văn (chú thích → `note`, `asterism` → dấu ngắt, số chú thích → ¹ ²). |
| Văn bản tiếng Anh | Có sẵn, căn 1–1 theo `paragraph_id` | **Không có** trong EPUB; chỉ có `gutenberg_en_id` | Sách chỉ có tiếng Việt hiển thị ở chế độ đơn ngữ, ẩn công cụ song ngữ/tra từ. **Cần quyết định — xem 11.2.** |
| Catalog | `catalog_books` | D1 `books` + `book_metadata` (`alternate_title`, `summary`, `translator`, `reading_level`) | Map sang `BookSummary`; ảnh bìa qua `/api/covers/<cover_key>` từ R2. `reading_level` (kiểu Gutenberg) chỉ dùng nếu là CEFR. |
| Từ điển | Có nghĩa tiếng Việt | `vocabulary_oxford`: định nghĩa **tiếng Anh** (Oxford + MW learner/school), IPA, CEFR, ví dụ, audio; **không có nghĩa Việt** | Popup và thẻ ôn tập hiển thị định nghĩa tiếng Anh khi chưa có nghĩa Việt; bundle offline = Oxford 3000 ∪ 5000. |

### 11.2. Quyết định cần bạn chốt

**(A) Nguồn tiếng Anh cho đọc song ngữ** — đây là tính năng lõi, hiện chưa chạy được với dữ liệu thật.

| Phương án | Ưu | Nhược |
| :--- | :--- | :--- |
| **A1. Pipeline xuất thêm JSON song ngữ** theo `content-schema` (mỗi đoạn có `en` + `vi`), lưu cạnh EPUB | Căn đoạn chính xác nhất (pipeline biết đoạn nào dịch từ đoạn nào); app đã hỗ trợ sẵn | Phải chạy lại xuất dữ liệu cho ~800 sách đã dịch |
| A2. App tự căn EPUB tiếng Việt với bản Gutenberg tiếng Anh theo thứ tự đoạn | Không đổi pipeline | Lệch ngay khi bản dịch gộp/tách đoạn; cần thuật toán căn + kiểm tra số đoạn từng chương; rủi ro chất lượng cao |

**Khuyến nghị: A1** — nếu pipeline dịch theo từng đoạn thì việc xuất thêm cặp `en/vi` thường rẻ hơn nhiều so với căn lại sau.

> ✅ **Đã chốt A1 (14/12/2026).** Đặc tả cho pipeline: [`bilingual_export_spec_vn.md`](bilingual_export_spec_vn.md). App đọc `bilingual/<book_id>/…` khi `books.bilingual_key` được đặt (migration `apps/web/d1/catalog-migrations/0001_add_bilingual_key.sql`), chưa có thì tự dùng EPUB — xuất dần được, không cần dừng app.

**(B) Nghĩa tiếng Việt cho từ điển** — người học VN cần nghĩa Việt.
- B1 (khuyến nghị): sinh nghĩa Việt **một lần** cho ~5.000 từ bằng LLM (vài USD), lưu vào cột mới, có người duyệt các từ A1–B1.
- B2: chỉ dùng định nghĩa tiếng Anh + AI giải thích theo ngữ cảnh (M4).

**(C) Bản quyền:** bảng có `source_url`, URL audio và định nghĩa trích từ Oxford Learner's Dictionaries và Merriam-Webster. Dùng cho sản phẩm thu phí có rủi ro pháp lý; nên xin license hoặc thay phần định nghĩa/audio bằng nguồn mở (Wiktionary, CMUdict) hoặc nội dung tự sinh (B1).

### 11.3. Còn giả định trong code (cần xác nhận)
- **Key file index trên R2**: code thử lần lượt `<epub_key>.index.json`, `<epub_key bỏ .epub>.index.json`, `<book_id>/index.json` (`INDEX_KEY_CANDIDATES` trong `apps/web/lib/server/cloudflare-source.ts`).
- **Cấu trúc `definition_json` / `mw_learner_definition_json`**: bộ trích đọc được nhiều dạng (mảng chuỗi, `definition`/`def`/`text`, `shortdef` của MW) nhưng cần 1 hàng dữ liệu thật để chắc chắn.
- Tên bucket R2 và `database_id` của 2 database D1 trong `apps/web/wrangler.jsonc`.
- Tìm kiếm catalog dùng `LIKE '%q%'` (quét toàn bảng — ổn với vài chục nghìn sách); nên chuyển sang FTS5 khi kho lớn hơn.
