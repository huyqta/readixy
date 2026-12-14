# Bản Thiết Kế Kiến Trúc, Tính Năng & Chiến Lược Thị Trường Việt Nam: Ứng Dụng Đọc Sách Lai (Readest × Bookxie)

Tài liệu này thiết kế trọn bộ **kiến trúc kỹ thuật, danh mục feature/function, lược đồ dữ liệu** và **phân tích mức độ phù hợp với thị trường Việt Nam** cho một nền tảng đọc sách điện tử kết hợp sức mạnh kỹ thuật của **Readest** với vòng lặp ghi nhớ & giữ chân người dùng của **Bookxie**.

---

## 1. Phân tích Thị trường Việt Nam: Phù hợp vs. Không phù hợp

Tại Việt Nam, một ứng dụng "chỉ để mở file EPUB" rất khó thu tiền vì người dùng quen dùng phần mềm miễn phí hoặc máy đọc sách Kindle/Boox. Tuy nhiên, nếu định vị là **Nền tảng Đọc sách Song ngữ & Học tiếng Anh tự nhiên (Read-to-Learn) + Kho sách kinh điển dịch chuẩn**, mức độ sẵn sàng chi trả (WTP) tăng lên gấp nhiều lần.

### Bảng đánh giá độ phù hợp (Vietnam Market Fit)

| Nhóm tính năng | Mức độ phù hợp tại VN | Phân tích thực tế & Cách điều chỉnh |
| :--- | :--- | :--- |
| **Đọc song ngữ Anh–Việt (Parallel Read / Tap-to-Peek)** | **Cực kỳ phù hợp** | Nhu cầu luyện đọc tiếng Anh (IELTS, TOEIC, sinh viên, người đi làm) rất lớn. Trên Desktop dùng chia 2 cột giống Readest; trên Mobile cần điều chỉnh thành **Tap-to-Peek** (chạm đoạn văn để trượt hiện bản dịch) vì màn hình điện thoại hẹp. |
| **Tap-to-Define + Gemini AI Context + FSRS + Memory Highlight** | **Cực kỳ phù hợp** | Người Việt rất ngại tự tạo thẻ Anki thủ công. Vòng lặp khép kín *Chạm từ -> Nghĩa Anh–Việt tức thì -> AI tạo mẹo nhớ -> FSRS nhắc ôn -> Từ đã thuộc phát sáng xanh* giải quyết đúng nỗi đau "đọc xong quên sạch từ mới". |
| **TTS + A-B Repeat + Highlight từng câu** | **Rất phù hợp** | Nhu cầu nghe sách nói (giống Fonos/Voiz FM) và luyện nghe tiếng Anh rất cao. Cần hỗ trợ giọng tiếng Việt tự nhiên + giọng Anh/Mỹ rõ ràng, có chế độ hẹn giờ ngủ (Sleep Timer) và lặp đoạn A–B. |
| **Zero-Spoiler AI & Tóm tắt theo chương** | **Rất phù hợp** | Độc giả Việt thường bỏ dở sách dài/kinh điển do quên tên nhân vật Tây hoặc đọc cách quãng. Tính năng "Nhắc lại cốt truyện đến chương hiện tại" không spoil cực kỳ giá trị. |
| **Book Pulse & Quote Card xuất ảnh 9:16** | **Rất phù hợp (Viral)** | Văn hóa chia sẻ trích dẫn sách, review sách trên **Facebook, Threads, TikTok, Instagram Story** cực mạnh. Biến Book Pulse & Quote thành thẻ ảnh thẩm mỹ giúp kéo traffic tự nhiên (zero-cost acquisition). |
| **Kho sách Gutenberg dịch Việt + BYOB (Tự tải EPUB)** | **Rất phù hợp (An toàn pháp lý)** | Kho sách Public Domain (đã hết bản quyền) + bản dịch riêng tạo nội dung mồi hợp pháp 100%, tránh rủi ro vi phạm bản quyền. Cho phép người dùng tự nạp EPUB cá nhân (chỉ lưu riêng tư). |
| **Thanh toán nội địa (VietQR / MoMo / ZaloPay)** | **Bắt buộc điều chỉnh** | Đa số người Việt (nhất là học sinh, sinh viên) không có thẻ Visa/Mastercard hoặc ngại auto-renew qua Stripe/Apple IAP. Bắt buộc hỗ trợ **chuyển khoản VietQR tự động, MoMo** với mức giá tâm lý **39.000đ–49.000đ/tháng** hoặc **299.000đ–399.000đ/năm**. |
| **Tích hợp PKM/E-ink (KOReader, CrossPoint, Obsidian, Readwise, Calibre)** | **Thị trường ngách (Làm sau)** | Tỷ lệ người dùng Obsidian/Readwise/KOReader tại VN nhỏ (chủ yếu dân IT/nghiên cứu). Không nên dồn lực ở bản MVP; chỉ cần mở nút **Export Markdown / Anki CSV** và **OPDS feed** ở giai đoạn 2. |
| **Focus Mode chặn App (Android AccessibilityService) & Home Widgets** | **Không phù hợp giai đoạn đầu** | Đòi hỏi app Native Android/iOS, quy trình duyệt quyền Accessibility của Google Play rất gắt (dễ bị từ chối). Nên bắt đầu bằng **Web App / PWA** tối ưu Mobile trước để ra mắt nhanh và không mất 15–30% phí Store. |
| **Mạng xã hội hoàn chỉnh (Forum, Chat DM, Follow)** | **Không phù hợp (Rủi ro pháp lý cao)** | Tại Việt Nam, mở diễn đàn/mạng xã hội cho phép người dùng tự do đăng bài và nhắn tin thuộc diện điều chỉnh chặt (giấy phép MXH theo Nghị định 147/2024/NĐ-CP) và tốn lớn chi phí kiểm duyệt nội dung độc hại/bản quyền. **Nên bỏ Forum/DM**, chỉ giữ tương tác an toàn như thả emoji Book Pulse ẩn danh hoặc chia sẻ ảnh ra MXH ngoài. |
| **Đa định dạng cũ (MOBI, AZW3, FB2, CBZ, OCR PDF scan)** | **Không cần thiết sớm** | Xử lý PDF scan và định dạng cũ làm phình codebase và tăng lỗi hiển thị. Tập trung làm **EPUB 3** mượt hoàn hảo chiếm 90% trải nghiệm cốt lõi. |

---

## 2. Kiến trúc Hệ thống (System Architecture)

Kiến trúc được thiết kế theo mô hình **Hybrid Edge + Local-First**, tận dụng tối đa stack hiệu năng cao, chi phí vận hành cực thấp: **Next.js App Router + OpenNext (Cloudflare Workers) + Cloudflare R2/D1 + Supabase + IndexedDB/OPFS**.

### Sơ đồ Kiến trúc Tổng thể

```mermaid
flowchart TB
    subgraph Client["Client Layer (Next.js 16 + React 19 + PWA)"]
        UI["UI Shell (Tailwind v4 + Shadcn/ui + Zustand)"]
        Reader["Dual Reader Engine (JSON Chapter Renderer + foliate-js)"]
        LocalDB["Offline Storage (IndexedDB / Dexie + OPFS cho BYOB EPUB)"]
        SRS["FSRS Engine (ts-fsrs chạy cục bộ)"]
        Audio["TTS Adapter (Web Speech / Edge TTS / Custom API)"]
    end

    subgraph Edge["Edge & API Layer (Cloudflare Workers via OpenNext)"]
        WAF["Cloudflare WAF + Rate Limit + Edge Cache Rules"]
        API["Next.js Route Handlers (/api/books, /api/ai, /api/tts, /api/pay)"]
        Dict["Cloudflare D1 (Từ điển Anh-Việt / Oxford <20ms)"]
        R2["Cloudflare R2 (Unpacked Gutenberg: manifest.json + chapters/*.json + covers)"]
    end

    subgraph CoreBackend["Core Data & Auth (Supabase)"]
        Auth["Supabase Auth (Google OAuth / Magic Link)"]
        PG["PostgreSQL + RLS (Library, Progress, Highlights, Vocab FSRS, Book Pulse)"]
        Sync["Supabase Realtime (Đồng bộ tiến độ & thẻ <1s)"]
    end

    subgraph External["External Services"]
        AI["Vercel AI SDK (Gemini Flash / OpenRouter)"]
        Pay["Thanh toán VN (VietQR / SePay / MoMo)"]
    end

    UI --> Reader
    UI --> SRS
    UI --> Audio
    Reader <--> LocalDB
    UI <--> WAF
    WAF --> API
    WAF --> R2
    API --> Dict
    API --> R2
    API --> AI
    API --> Pay
    UI <--> Auth
    UI <--> PG
    UI <--> Sync
```

### Nguyên tắc Kiến trúc Cốt lõi (Tránh lỗi tốn chi phí & giật lag)

1. **Tách đôi luồng hiển thị sách (Dual Rendering Strategy):**
   - **Sách hệ thống (Kho Gutenberg song ngữ):** Đã được bóc tách sẵn thành `manifest.json` + `chapters/<index>.json` (chứa từng cặp đoạn văn `en` / `vi` có `paragraph_id` khớp 1-1) trên **Cloudflare R2** và cache qua Edge Cache. Khi đọc, trình duyệt chỉ tải đúng 1 chương (~30–80KB) và preload chương kế tiếp -> mở sách gần như tức thì (`<150ms`), dễ dàng vẽ **Memory Highlight** và **Tap-to-Peek song ngữ** trên DOM chuẩn mà không bị giới hạn bởi iframe.
   - **Sách người dùng tự tải lên (BYOB EPUB):** Parse và render trực tiếp bằng **`foliate-js`** ngay trên trình duyệt, lưu file nhị phân trong **OPFS / IndexedDB** để đọc offline hoàn toàn mà không tốn băng thông R2 (chỉ cho phép đồng bộ file lên R2 ở gói trả phí).
2. **Chiến lược AI tiết kiệm 95% chi phí Token:**
   - Tra từ lần đầu luôn truy vấn **Cloudflare D1** (từ điển Anh–Việt/Oxford tĩnh) -> chi phí \$0, phản hồi `<20ms`.
   - Chỉ gọi **Gemini Flash (qua Vercel AI SDK `generateObject`)** khi người dùng bấm *"Lưu & Giải thích ngữ cảnh"*, và chỉ gửi đúng `word + sentence + book_title + chapter_title` (~120 tokens/lượt).
   - Kết quả giải thích AI theo cặp `(book_id, chapter_index, normalized_word)` được **cache chung trên D1/Postgres** để người dùng sau bấm vào cùng từ đó trong cùng cuốn sách không tốn tiền gọi lại AI.
3. **Bảo vệ hạ tầng Edge:** Bật Cloudflare Cache Rules cho mọi asset tĩnh trên R2 (`chapters/*.json`, `cover_vi.png`), áp đặt WAF Rate Limiting cho endpoint `/api/ai/*` và `/api/tts/*` theo `user_id` và gói cước.

---

## 3. Thiết kế Chi tiết Module, Feature & Function

### Module 1: Thư viện 3D & Khám phá sách (Library & Catalog)
*Kết hợp thẩm mỹ Bookxie + cấu trúc quản lý mạnh của Readest.*

| Feature | Mô tả hành vi (User Experience) | Core Functions / APIs |
| :--- | :--- | :--- |
| **Kệ sách 2 chế độ (Cover & 3D Spine)** | Chuyển đổi giữa lưới bìa sách AI (2:3) và kệ gáy sách 3D có độ dày tỷ lệ theo số trang. | `useLibraryStore.setViewMode('cover' \| 'spine')`, `calculateSpineWidth(wordCount)` |
| **Phân loại & Tìm kiếm Kho Gutenberg** | Lọc theo thể loại (3-tier waterfall), trình độ tiếng Anh (A2–C1), có bản dịch song ngữ; tìm kiếm toàn văn theo tên/tác giả/tag. | `GET /api/catalog?category=&level=&q=`, `searchLibraryLocal(query)` |
| **Quản lý Kệ & Trạng thái** | Kệ mặc định (Đang đọc, Muốn đọc, Đã xong, Sách cá nhân) + kệ tự tạo; chế độ **Ẩn bìa sách** (Hide Covers) khi đọc nơi công cộng. | `upsertUserShelf()`, `togglePrivacyCovers()` |
| **Nhập sách cá nhân (BYOB)** | Kéo thả file `.epub`, tự trích xuất metadata/bìa và tính `content_hash` (SHA-256) để chống trùng lặp khi sync. | `importLocalEpub(file) -> { bookHash, metadata }`, `saveToOPFS()` |

### Module 2: Trình đọc Song ngữ & Tùy biến sâu (Core Reader)
*Kết hợp sức mạnh dàn trang của Readest + tối ưu hóa cho đọc song ngữ trên Mobile VN.*

| Feature | Mô tả hành vi (User Experience) | Core Functions / APIs |
| :--- | :--- | :--- |
| **3 Chế độ Song ngữ linh hoạt** | 1. **Đơn ngữ** (chỉ Việt hoặc chỉ Anh).<br>2. **Parallel Read (Desktop):** Chia 2 cột Anh–Việt, thanh kéo 20%–80%, cuộn đồng bộ theo `paragraph_id`.<br>3. **Tap-to-Peek / Interlinear (Mobile):** Đọc tiếng Anh, chạm vào bất kỳ đoạn nào để trượt hiện bản dịch tiếng Việt ngay bên dưới. | `setReadingMode('single' \| 'parallel' \| 'peek')`, `syncScrollByParagraphId(pId)` |
| **Tùy biến Global vs. Per-book** | Chỉnh Font Việt hóa (Literata, Lora, Inter, Merriweather), cỡ chữ, giãn dòng, lề, 5 Theme (Sáng, Giấy cũ Sepia, Tối, AMOLED, Xanh dịu mắt). Cho phép bật **"Chỉ áp dụng cho sách này"**. | `resolveEffectiveStyle(globalSettings, bookOverrideSettings)` |
| **Công cụ tập trung (Focus Aids)** | **Reading Ruler** (thước kẻ theo dòng), **Paragraph Mode** (làm mờ các đoạn xung quanh), **Auto Scroll** mượt theo WPM. | `toggleReadingRuler()`, `startAutoScroll(speedWpm)` |
| **Lưu & Đồng bộ vị trí đọc** | Lưu vị trí theo `(chapter_index, paragraph_id, cfi)` vào IndexedDB tức thì và debounce đồng bộ lên Supabase Realtime mỗi 5 giây / khi rời trang. | `saveProgressLocal()`, `syncProgressDebounced()` |

### Module 3: Từ điển Tức thì, AI Flashcard & Vòng lặp FSRS (Learn Engine)
*Vũ khí giữ chân người dùng cốt lõi học từ Bookxie + Word Lens của Readest.*

| Feature | Mô tả hành vi (User Experience) | Core Functions / APIs |
| :--- | :--- | :--- |
| **Tra từ 0ms (D1 Dictionary)** | Chạm vào bất kỳ từ tiếng Anh nào -> hiện popup nghĩa tiếng Việt, phiên âm IPA, nút nghe phát âm chuẩn và loại từ ngay lập tức. | `GET /api/dict/lookup?word=...` (Cloudflare D1) |
| **Làm giàu thẻ bằng AI (Memory Hook)** | Bấm **"Học từ này"** -> lưu flashcard và gọi Gemini AI (chạy nền) để bổ sung: nghĩa đúng trong ngữ cảnh câu đang đọc, 2 câu ví dụ ngắn, từ đồng nghĩa và **Mẹo nhớ (Memory Hook)** bằng tiếng Việt. | `POST /api/ai/enrich-card { word, sentence, bookId, chapterIdx }` |
| **Ôn tập FSRS tích hợp** | Hàng đợi ôn tập thẻ đến hạn ngay trong app (4 mức: *Quên / Khó / Tốt / Dễ*), tự động tính ngày ôn tiếp theo bằng thuật toán FSRS. | `reviewCard(cardId, rating: 1\|2\|3\|4)` dùng `ts-fsrs` |
| **Memory Highlight & Word Lens** | Khi render chương sách, tự động tokenize và đối chiếu từ vựng của user:<br>- Từ đang học (`Learning`): gạch chân nét đứt, hover/chạm hiện nghĩa ngắn (Word Lens).<br>- Từ đã thuộc (`Mastered`): tô nền phát sáng màu xanh lá dịu (Memory Highlight). | `annotateTextWithVocab(html, userVocabMap)` |
| **Xuất sang Anki** | Cho phép power-user xuất toàn bộ bộ từ vựng ra file `.csv` / `.apkg` (kèm câu ngữ cảnh và phiên âm). | `exportVocabToAnkiCSV(cards)` |

### Module 4: Đọc to (TTS), Read-Along & Luyện nghe
*Học từ Adapter Pattern và A-B Repeat của Readest.*

| Feature | Mô tả hành vi (User Experience) | Core Functions / APIs |
| :--- | :--- | :--- |
| **Universal TTS Adapter** | Miễn phí dùng Web Speech API; gói Pro dùng giọng Neural (Edge TTS / Azure / OpenAI-compatible) cho cả tiếng Anh và tiếng Việt. | `TTSProvider.synthesize(text, voiceId, rate)` |
| **Sentence & Word Highlighting** | Tự động cuộn trang và tô sáng câu/từ đang được đọc to. | `onBoundaryWord(charIndex) -> highlightRange()` |
| **A-B Repeat & Sleep Timer** | Chọn điểm A và điểm B trong đoạn văn để nghe lặp liên tục (luyện shadowing tiếng Anh); hẹn giờ tự tắt sau 15/30/60 phút hoặc hết chương. | `setABLoop(startSentenceId, endSentenceId)`, `setSleepTimer(mins)` |

### Module 5: Ghi chú, Trích dẫn & Trợ lý AI Không Spoiler
*Kết hợp X-Ray / Global Notes của Readest với Zero-Spoiler AI của Bookxie.*

| Feature | Mô tả hành vi (User Experience) | Core Functions / APIs |
| :--- | :--- | :--- |
| **Highlight, Note & Global Note** | Highlight nhiều màu, thêm ghi chú; tùy chọn **Global Note** (áp dụng ghi chú cho mọi lần xuất hiện của tên nhân vật/thuật ngữ trong sách). | `createAnnotation({ type, range, color, isGlobal })` |
| **Zero-Spoiler AI Assistant** | Hỏi AI về nhân vật, sự kiện hoặc bấm **"Tóm tắt đến đoạn mình đang đọc"**. Hệ thống chỉ đưa ngữ cảnh từ Chương 1 đến `current_chapter_index` (hoặc trích từ *Continuity Notes* đã cắt theo chương) để đảm bảo **0% spoiler**. | `POST /api/ai/insight { bookId, maxChapterIdx, query }` |
| **Quote Card Generator (9:16 & 1:1)** | Chọn 1 đoạn văn hay -> tạo ảnh trích dẫn chuẩn editorial (chọn 4–5 template nền giấy/tối/gradient, tên sách, tác giả, watermark nhỏ) tải về hoặc share trực tiếp lên Facebook/Threads/TikTok. | `renderQuoteCardToPNG(quote, bookMeta, theme)` (HTML5 Canvas) |
| **Export Ghi chú** | Xuất toàn bộ highlight + ghi chú của sách ra Markdown (kèm câu ngữ cảnh) để dán vào Obsidian/Notion. | `exportAnnotationsMarkdown(bookId)` |

### Module 6: Thói quen, Thống kê & Book Pulse (Retention Loop)
*Vũ khí giữ chân và tạo tăng trưởng tự nhiên học từ Bookxie.*

| Feature | Mô tả hành vi (User Experience) | Core Functions / APIs |
| :--- | :--- | :--- |
| **Book Pulse (Bản đồ cảm xúc)** | Cuối mỗi chương (hoặc ngay trên đoạn văn), người dùng chọn 1 emoji cảm xúc (🤯 😭 😍 😂 😡 🤔). Hệ thống vẽ đường cong SVG biến thiên cảm xúc xuyên suốt cuốn sách và cho xuất ảnh thẻ chia sẻ 1 chạm. | `recordChapterPulse(bookId, chapterIdx, emoji)`, `generateBookPulseSVG(pulses)` |
| **Reading Analytics & Streak** | Tự động đo thời gian đọc thực tế (dừng khi tab ẩn/không tương tác >60s), tính tốc độ đọc (WPM), chuỗi ngày liên tục (Daily Streak), Lịch đọc theo tháng và Tỷ lệ nhớ từ vựng. | `trackReadingHeartbeat()`, `getMonthlyReadingCalendar()` |
| **Mục tiêu năm & Nhắc nhở thông minh** | Đặt mục tiêu số cuốn/năm (lấp đầy bìa sách khi hoàn thành); nhắc đọc qua Web Push/Email tối đa 1 lần/ngày, tôn trọng giờ yên tĩnh (22:00–07:00). | `updateAnnualGoal()`, `scheduleSmartReminder()` |

### Module 7: Tài khoản, Gói cước & Thanh toán Việt Nam

| Gói cước | Giá đề xuất (VN) | Quyền lợi |
| :--- | :--- | :--- |
| **Miễn phí (Free)** | 0đ | Đọc không giới hạn kho sách Gutenberg đơn ngữ + BYOB offline, tra từ điển D1 không giới hạn, tối đa 10 thẻ AI/ngày, ôn tập FSRS không giới hạn, Web Speech TTS, tạo Quote Card & Book Pulse. |
| **Pro (Học & Đọc sâu)** | **49.000đ/tháng** hoặc **349.000đ/năm** | Mở khóa **Đọc song ngữ Parallel Read / Tap-to-Peek**, AI Flashcard & Zero-Spoiler AI (hạn mức cao), giọng đọc Neural TTS + A-B Repeat, đồng bộ đa thiết bị không giới hạn (gồm 5GB R2 cho BYOB EPUB), xuất Anki/Markdown/OPDS. |
| **Thanh toán** | VietQR (tự động đối soát webhook qua SePay/Casso) + MoMo | Không yêu cầu thẻ quốc tế; tặng dùng thử Pro 7 ngày không cần nhập thông tin thanh toán. |

---

## 4. Thiết kế Cơ sở Dữ liệu Cốt lõi (Supabase PostgreSQL)

```sql
-- 1. Kho sách hệ thống & Metadata sách BYOB
CREATE TABLE books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type TEXT NOT NULL CHECK (source_type IN ('gutenberg', 'byob')),
  gutenberg_id INT UNIQUE,
  content_hash TEXT, -- SHA-256 cho sách BYOB để dedup
  title_en TEXT NOT NULL,
  title_vi TEXT,
  author TEXT,
  category TEXT,
  cefr_level TEXT, -- A2, B1, B2, C1
  word_count INT,
  r2_manifest_path TEXT, -- vd: gutenberg/1342/manifest.json
  cover_vi_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Tủ sách cá nhân & Tiến độ đọc
CREATE TABLE user_library (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'reading' CHECK (status IN ('want_to_read', 'reading', 'finished')),
  shelf_name TEXT DEFAULT 'Default',
  current_chapter_idx INT DEFAULT 0,
  current_paragraph_id TEXT,
  current_cfi TEXT, -- dùng cho foliate-js (BYOB)
  progress_pct NUMERIC(5,2) DEFAULT 0,
  book_settings JSONB DEFAULT '{}'::jsonb, -- Per-book override
  last_read_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, book_id)
);

-- 3. Highlight, Ghi chú & Global Notes
CREATE TABLE annotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  chapter_idx INT NOT NULL,
  paragraph_id TEXT,
  cfi_range TEXT,
  selected_text TEXT NOT NULL,
  surrounding_sentence TEXT,
  note_text TEXT,
  color TEXT DEFAULT 'yellow',
  is_global BOOLEAN DEFAULT false,
  is_quote BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Thẻ từ vựng AI & Trạng thái thuật toán FSRS
CREATE TABLE vocab_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  book_id UUID REFERENCES books(id) ON DELETE SET NULL,
  chapter_idx INT,
  word TEXT NOT NULL,
  lemma TEXT NOT NULL, -- từ gốc để match Memory Highlight
  phonetic TEXT,
  definition_vi TEXT NOT NULL,
  context_sentence TEXT,
  ai_enrichment JSONB, -- { context_meaning, examples[], related_words[], memory_hook }
  -- Trường chuẩn của thuật toán FSRS (ts-fsrs)
  fsrs_state SMALLINT DEFAULT 0, -- 0:New, 1:Learning, 2:Review, 3:Relearning
  fsrs_stability DOUBLE PRECISION DEFAULT 0,
  fsrs_difficulty DOUBLE PRECISION DEFAULT 0,
  fsrs_reps INT DEFAULT 0,
  fsrs_lapses INT DEFAULT 0,
  due_at TIMESTAMPTZ DEFAULT now(),
  last_review_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, lemma)
);

-- 5. Book Pulse (Cảm xúc theo chương) & Phiên đọc (Thống kê)
CREATE TABLE book_pulses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  chapter_idx INT NOT NULL,
  emoji TEXT NOT NULL, -- '🤯', '😭', '😍', '😂', '😡', '🤔'
  intensity SMALLINT DEFAULT 2, -- 1..3 để vẽ biên độ đường cong
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, book_id, chapter_idx)
);

CREATE TABLE reading_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  session_date DATE NOT NULL DEFAULT CURRENT_DATE,
  duration_seconds INT NOT NULL DEFAULT 0,
  words_read INT NOT NULL DEFAULT 0,
  UNIQUE(user_id, book_id, session_date)
);
```

---

## 5. Lộ trình Triển khai Đề xuất (3 Giai đoạn)

1. **Giai đoạn 1 — MVP "Đọc Song Ngữ & Nhớ Từ" (4–6 tuần):**
   - Triển khai Web App/PWA trên Cloudflare Workers + R2 + Supabase.
   - Đọc kho Gutenberg song ngữ (Parallel Read trên Desktop + Tap-to-Peek trên Mobile) + tùy biến giao diện cơ bản.
   - Tra từ 0ms qua Cloudflare D1 + AI Flashcard (Memory Hook) + ôn tập `ts-fsrs` + **Memory Highlight**.
   - Tích hợp thanh toán **VietQR / MoMo** cho gói Pro.
2. **Giai đoạn 2 — Viral Growth & Audio (4 tuần tiếp theo):**
   - Ra mắt **Quote Card Generator (9:16)** và **Book Pulse** chia sẻ 1 chạm lên Facebook/Threads/TikTok.
   - Bổ sung **Zero-Spoiler AI**, **TTS Neural + A-B Repeat**, Kệ sách 3D Spine View, Reading Streak & Calendar.
   - Mở tính năng BYOB (import EPUB cá nhân qua `foliate-js` + IndexedDB/OPFS).
3. **Giai đoạn 3 — Hệ sinh thái & Đa nền tảng (Khi có doanh thu ổn định):**
   - Cung cấp **OPDS Feed** cho tài khoản Pro (đọc kho sách của bạn ngay trong Readest / KOReader).
   - Export Anki / Obsidian Markdown.
   - Đóng gói ứng dụng di động (Capacitor hoặc Tauri v2 Mobile) để mở khóa Home Screen Widgets và trải nghiệm offline sâu hơn.
