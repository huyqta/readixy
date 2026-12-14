# Readest — Toàn Bộ Tính Năng, Kiến Trúc & Công Nghệ

**Website:** [readest.com](https://readest.com) | **Web App:** [web.readest.com](https://web.readest.com) | **GitHub:** [github.com/readest/readest](https://github.com/readest/readest) | **Tài liệu:** [readest.com/docs](https://readest.com/docs)
**Đơn vị phát triển:** Bilingify LLC | **Giấy phép:** Mã nguồn mở AGPL-3.0 (có thể tự host)
**Định vị sản phẩm:** Trình đọc ebook & PDF đa nền tảng mã nguồn mở (viết lại hiện đại từ Foliate), hướng đến người đọc chuyên sâu, nghiên cứu, học ngoại ngữ và hệ sinh thái quản trị tri thức (PKM).

---

## 1. Nền tảng hỗ trợ & Mô hình kinh doanh

### Nền tảng & Điểm chạm
- **Desktop:** Windows, macOS, Linux (hỗ trợ Flatpak trên Flathub và Nix flake).
- **Mobile:** iOS, iPadOS (App Store / TestFlight), Android (Google Play / GitHub Releases).
- **Web:** Chạy trực tiếp trên trình duyệt tại [web.readest.com](https://web.readest.com) không cần cài đặt.
- **Máy đọc sách E-ink:** Tích hợp sâu với **KOReader** (Kindle/Kobo/Android e-ink) và **CrossPoint 2.0** (firmware mở cho Xteink X3, X4 và thiết bị FreeInk).
- **Tiện ích mở rộng:** Extension trình duyệt **"Send to Readest"** và **Windows Thumbnail Shell Extension** (hiển thị ảnh bìa sách EPUB trực tiếp trong Windows Explorer).

### Gói cước & Monetization ([readest.com/pricing](https://readest.com/pricing))
| Gói | Giá | Cloud Sync | Dịch AI / ngày | Thiết bị | Quyền lợi nổi bật |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Free** | \$0/tháng | 500 MB | 10.000 ký tự | Tối đa 3 | Đồng bộ đa nền tảng, tùy biến cơ bản, TTS, dịch Google/Azure/DeepL |
| **Plus** | \$4.99/tháng | 5 GB | 100.000 ký tự | Không giới hạn | Unlimited AI Read Aloud, Readest Voice (Plus), DeepL Pro, mở khóa toàn bộ tùy biến & cloud storage |
| **Pro** | \$9.99/tháng | 20 GB | 500.000 ký tự | Không giới hạn | Readest Voice (Plus + Pro), Early Feature Access, Advanced AI Tools |

Ngoài ra Readest hỗ trợ mua gói **Full Customization** một lần (không gồm Readest Voice), thẻ quà tặng (Gift Card 1 năm Plus/Pro), quyên góp (GitHub Sponsors, PayPal, crypto), và cho phép **self-host** toàn bộ backend đồng bộ.

---

## 2. Danh mục toàn bộ tính năng (Features)

### 2.1. Định dạng tệp & Trình hiển thị (Rendering Engine)
- **Đa định dạng:** Hỗ trợ EPUB (reflowable & fixed-layout), PDF, MOBI, KF8 (AZW3), FB2, CBZ (truyện tranh), TXT, HTML, Markdown (MD), DOCX, RTF và nhập trực tiếp từ văn bản dán (pasted text).
- **Chế độ hiển thị:** Chuyển linh hoạt giữa cuộn dọc (Scroll mode) và lật trang (Paginated mode); chế độ 2 trang (two-page spread); hiệu ứng lật trang (Page Flip, Paper Curl); xem trước trang khi kéo thanh tiến độ.
- **Xử lý PDF & Truyện tranh nâng cao:**
  - Hòa trộn PDF theo theme đọc (smart image inversion cho nền tối/sepia).
  - Hiển thị thumbnail từng trang trong Mục lục (TOC).
  - Chọn văn bản và highlight mượt trên PDF scan (kể cả trang scan độ phân giải rất lớn trên iOS).
  - Thứ tự đọc từ phải sang trái (RTL) cho manga/comic và sách fixed-layout; trang đôi rộng tự tách spread riêng.
- **Xử lý hình ảnh & Mã nguồn:**
  - Xem ảnh bìa toàn màn hình có phóng to/thu nhỏ; chuột phải / nhấn giữ để Copy hoặc Save bất kỳ ảnh minh họa nào trong EPUB, comic, PDF.
  - Làm trong suốt nền trắng của hình ảnh minh họa (transparent white image backgrounds) để hòa hợp với nền tối/sepia.
  - **Code Syntax Highlighting:** Tô màu cú pháp cho sách lập trình, tài liệu kỹ thuật.

### 2.2. Parallel Read — Đọc song song đa khung (Signature Feature)
- **Chia màn hình linh hoạt:** Mở 2 sách cùng lúc dạng trái–phải (màn hình ngang) hoặc trên–dưới (màn hình dọc/điện thoại).
- **Thanh kéo tỷ lệ:** Kéo thanh chia từ 20% đến 80% (hỗ trợ cả bàn phím Tab + mũi tên) để tạo cột tham khảo hẹp bên cạnh sách chính.
- **Độc lập từng khung:** Mỗi khung có Mục lục, cài đặt font/theme và tiến độ đọc riêng.
- **Parallel Sync:** Đồng bộ cuộn/lật trang giữa 2 cuốn sách (có hỗ trợ độ lệch vị trí/offset) — tối ưu cho đọc song ngữ (nguyên tác + bản dịch) hoặc đối chiếu ấn bản.
- **Đọc nhiều hơn 2 sách:** Hỗ trợ mở 3–4 sách dạng lưới 2×2, hoặc nhiều hơn dạng lưới 3×3; có thể mở 2 phiên của cùng 1 cuốn sách để vừa đọc chương mới vừa tra cứu chương cũ.

### 2.3. Tùy biến giao diện, Kiểu chữ & Điều khiển
- **Phân tầng Global vs. Per-book Settings:** Mọi chỉnh sửa mặc định áp dụng toàn cục, nhưng có thể chuyển sang **"Apply to This Book"** cho từng cuốn đặc thù (VD: sách giáo khoa chữ nhỏ hoặc fixed-layout) mà không ảnh hưởng các sách khác.
- **Typography chuyên sâu:** Tùy chỉnh font chữ, kích thước, khoảng cách dòng, lề, căn chỉnh, bỏ qua font mặc định của nhà xuất bản (ignore publisher fonts), tô sáng hội thoại (dialogue highlighting), quy tắc soát lỗi hiển thị (proofread rules).
- **Đồng bộ Custom Fonts:** Tự động đồng bộ font tùy chỉnh qua WebDAV, S3, Google Drive, OneDrive và iCloud.
- **Theme & Ánh sáng:** Nhiều theme dựng sẵn (Light, Sepia, Dark...) và tạo theme màu tùy chỉnh; vuốt dọc cạnh màn hình để chỉnh độ sáng trên di động.
- **Phím tắt & Cử chỉ:** Toàn bộ phím tắt bàn phím & chuột đều tùy biến được; tích hợp **Command Palette** (`Ctrl+Shift+P`); hỗ trợ gán nút cứng âm lượng để lật trang trên di động.

### 2.4. Công cụ hỗ trợ tập trung, Đọc nhanh & Trợ năng
- **Reading Ruler (Thước đọc):** Thước kẻ ngang hỗ trợ theo dõi từng dòng (line-following & straight-line).
- **Paragraph Mode (`Shift+P`):** Chế độ đọc tập trung từng đoạn văn.
- **Auto Scroll (`Shift+A`):** Tự động cuộn/quét trang mới với các nấc tốc độ mịn.
- **Speed Reading / RSVP (`Shift+V`):** Chế độ đọc nhanh hiển thị từ tuần tự tại điểm cố định.
- **Accessibility:** Điều hướng 100% bằng bàn phím (kể cả chọn văn bản chỉ dùng bàn phím) và hỗ trợ đầy đủ trình đọc màn hình VoiceOver, TalkBack, NVDA, Orca.

### 2.5. Ghi chú, Highlight, Vẽ tay & Notebook / X-Ray
- **Annotations & Highlighting:** Highlight tức thì (Instant Mode), Bookmark, Ghi chú (Notes).
- **Global Highlights & Global Notes:** Tạo highlight hoặc ghi chú áp dụng tự động cho **mọi lần xuất hiện** của cụm từ/đoạn văn đó trong toàn bộ cuốn sách.
- **Instant Draw (Vẽ tay):** Vẽ trực tiếp lên trang sách, hỗ trợ cử chỉ chạm 2 ngón / 3 ngón để Undo / Redo (và đang mở rộng bút cảm ứng Handwriting Annotations).
- **Notebook Panel (`N`):** Bảng ghi chép riêng cho từng sách (có thể ghim cố định cạnh trang đọc trên desktop/tablet), tích hợp các tab: **Viết ghi chú tự do**, **Dictionary** (ghim kết quả tra từ), **AI**, và **X-Ray**.
- **Xuất & Nhập ghi chú:** Xuất kèm câu ngữ cảnh xung quanh highlight; xuất Markdown; nhập/xuất định dạng **MoonReader (.mr)**; đồng bộ trực tiếp với **Readwise** (gồm cả bookmarks), **Obsidian** (ghi thẳng vào Vault folder), và **Notion**.

### 2.6. Từ điển, Dịch thuật & Học từ vựng
- **Tra từ điển đa nguồn:**
  - Trực tuyến: Wiktionary, Wikipedia, từ điển hệ thống (iOS/macOS/Android).
  - Ngoại tuyến (Offline packs): Hỗ trợ nhập gói từ điển **Yomitan (ZIP/RDICT)**, **MDict**, và **StarDict**.
  - **AI Context Dictionary:** Giải thích từ theo đúng ngữ cảnh câu/đoạn đang đọc.
  - Tự động phát âm khi tra từ, nhận diện từ có dấu tốt hơn, ghim từ điển ngay trong Notebook.
- **Dịch thuật tích hợp (`Ctrl+T`):**
  - Dịch từ 1 câu đến toàn bộ đoạn/sách ngay trong popup, tự động nhận diện ngôn ngữ nguồn, hỗ trợ văn bản RTL (tiếng Ả Rập, Do Thái).
  - Nhà cung cấp sẵn có: **DeepL (Pro)**, **Azure Translator**, **Google Translate**, **Yandex Translate**.
  - **Custom Translators:** Cho phép tự gắn API dịch tùy chỉnh kèm **thư viện prompt tái sử dụng** (reusable prompt library).
- **Vocabulary Builder & Anki Sync:**
  - Xây dựng danh sách từ vựng cá nhân, đánh dấu trạng thái **Learning** hoặc **Mastered**.
  - **Word Lens:** Hiển thị gợi ý nghĩa nhanh ngay trên văn bản cho các từ đang học.
  - **Anki Integration:** Đẩy thẻ từ vựng giàu dữ liệu sang Anki (bao gồm định nghĩa từ điển, file âm thanh phát âm, tự chia deck theo từng ngôn ngữ).

### 2.7. Đọc to (TTS), Sách nói (Audiobook) & Read-Along
- **4 động cơ TTS dựng sẵn + Custom TTS:**
  1. **Native System TTS** (Android, iOS Apple Speech, Linux Speech Dispatcher — chạy hoàn toàn offline trên máy).
  2. **Web Speech API** (cho bản Web).
  3. **Microsoft Edge TTS** (giọng neural đám mây tự nhiên, đa ngôn ngữ).
  4. **Readest Voice** (giọng neural cao cấp do Readest host riêng cho gói Plus/Pro).
  5. **Custom TTS Services:** Tự cấu hình bất kỳ endpoint tương thích OpenAI `/audio/speech` (Base URL, API Key, Model, Voices, Instructions, định dạng MP3/WAV).
- **Trải nghiệm nghe nâng cao:**
  - Tự động phát hiện và đọc đa ngôn ngữ ngay trong cùng một cuốn sách.
  - Đánh dấu câu và từng từ đang đọc (Sentence & Word Highlighting, tùy chỉnh kiểu gạch chân như Squiggly & màu sắc).
  - **A-B Repeat:** Lặp lại đoạn từ điểm A đến điểm B (cực hữu ích để luyện nghe ngoại ngữ).
  - Nghe thử giọng, lưu giọng yêu thích, đặt giọng mặc định theo từng ngôn ngữ, đọc riêng đoạn bôi đen (`Ctrl+R`).
  - Phát nền ổn định với điều khiển màn hình khóa, phím media hệ thống, và **CarPlay**; đồng bộ file âm thanh đã tải offline giữa các thiết bị.
- **Read-Along Narration & Audiobook:**
  - Phát **EPUB 3 Media Overlays (SMIL)** với highlight đồng bộ theo thời gian thực (tương thích Storyteller).
  - **Pair Audiobook:** Ghép một file sách nói cục bộ (`.m4b`, `.mp3`, `.m4a`) với file EPUB; chỉ cần khớp 1 chương mẫu, Readest tự ánh xạ tuần tự các chương còn lại.
  - Kết nối trực tiếp **Audiobookshelf** (stream hoặc tải nghe offline), stream audiobook từ **OPDS** và **BookOrbit**.

### 2.8. Quản lý thư viện & Nhập sách đa kênh
- **Tổ chức thư viện quy mô lớn:** Xử lý hàng nghìn cuốn sách mượt mà; hỗ trợ nhiều kệ sách (Bookshelves: Recently read, Audiobooks, Podcasts, Default, Finished và kệ tự tạo).
- **Sắp xếp & Phân nhóm:** Sắp xếp đa tầng (Sort by -> Then by) hoặc kéo thả thủ công (Custom order); tự động nhóm theo Tác giả, Series (có huy hiệu `#N`), Tags, Subjects, Trạng thái; hỗ trợ **Nhóm lồng nhau (Nested Groups)** kiểu đường dẫn `Fiction/Fantasy`; gắn tag hàng loạt.
- **Tìm kiếm toàn văn (Full-Text Search):** Tìm kiếm nội dung bên trong 1 cuốn sách hoặc xuyên suốt toàn bộ thư viện / nhóm sách đang mở.
- **Quyền riêng tư & Tiện ích:** Chế độ **Hide covers** (ẩn bìa sách bằng placeholder trên màn hình công cộng); tìm kiếm ảnh bìa ngay trong app; chia sẻ bộ sưu tập sách dạng bundle; đọc sách tại chỗ (**Read books in place**) từ thư mục ngoài mà không cần nhân bản file (có lọc định dạng & dung lượng).
- **Đa kênh nhập sách:**
  - **Send to Readest:** Kéo thả trên `web.readest.com/send`, gửi qua **Email-to-Readest** (hàng đợi tới 50 file, cấp lại địa chỉ email mới nếu bị lộ), Extension trình duyệt, Share Sheet di động.
  - **Web Page Clipping & Web Novel Importer:** Mở trình duyệt tích hợp, đăng nhập website, cắt bài viết hoặc chọn từng chương truyện mạng (kèm ảnh minh họa, tận dụng session đã đăng nhập) để đóng gói thành file EPUB.
  - **Nearby BookDrop:** Gửi/nhận sách qua mạng LAN P2P (tương thích giao thức **LocalSend** và plugin KOReader).
  - **OPDS & Calibre:** Duyệt và tải trực tiếp từ mọi server OPDS và plugin Calibre.

### 2.9. Đồng bộ, Sao lưu & Hệ sinh thái tích hợp
- **Kiến trúc Cloud-Only + Local-First:** Tách bạch giữa **Library Entry** (metadata, tiến độ, highlight, note — nhẹ, tự đồng bộ mọi máy) và **Book File** (EPUB/PDF — nằm trên cloud, chỉ tải về khi người dùng bấm mở, giữ nhẹ bộ nhớ thiết bị).
- **Đăng nhập & Quản lý thiết bị:** Google, Apple, GitHub, Discord, Email, và **đăng nhập bằng mã QR** từ thiết bị đã đăng nhập; xem danh sách thiết bị và đăng xuất từ xa.
- **Đa nhà cung cấp lưu trữ (BYO Cloud):** Ngoài Readest Cloud, người dùng có thể đồng bộ qua **WebDAV** (Nextcloud/ownCloud), **S3**, **Google Drive**, **OneDrive**, **iCloud** (kèm công cụ dọn dẹp file rác trên server).
- **Tích hợp bên thứ 3 rộng khắp:** KOReader (2 chiều, dedup theo content hash, background sync), CrossPoint 2.0 (E-ink SD plugin), Grimmory (self-hosted library), Readwise, Hardcover (GraphQL), Pagebound, Obsidian, Notion, BookOrbit, Calibre, Audiobookshelf, LocalSend.

### 2.10. Thống kê đọc & Tính năng AI
- **Reading Statistics:** Dashboard thống kê thói quen đọc, lịch đọc hàng tháng (monthly reading calendar), tốc độ đọc, đồng bộ/gộp/xóa thống kê trên mọi thiết bị (tổng hợp cả phiên đọc từ CrossPoint e-ink).
- **AI & Lộ trình:** Đã có tab AI trong Notebook, AI Context Dictionary, hỗ trợ gắn AI Provider (OpenAI, Ollama local...); đang phát triển tính năng tóm tắt sách/chương bằng AI (AI-Powered Summarization) và mở rộng ghi chú viết tay.

---

## 3. Công nghệ & Kiến trúc hệ thống (Tech Stack)

Tham chiếu trực tiếp từ [architecture.md](https://github.com/readest/readest/blob/main/apps/readest-app/docs/architecture.md) và [DeepWiki Readest](https://deepwiki.com/readest/readest):

| Lớp hệ thống | Công nghệ sử dụng | Vai trò & Điểm kỹ thuật đáng chú ý |
| :--- | :--- | :--- |
| **Frontend UI** | **Next.js 16** (App Router + Pages Router, SSG), **React 19**, **TypeScript**, **Tailwind CSS** | Một codebase duy nhất (`apps/readest-app`) chạy chung trên Web, Desktop và Mobile. |
| **State Management** | **Zustand** | Quản lý state nhẹ, tách biệt theo từng store (settings, library, reading views). |
| **Native Shell (Desktop/Mobile)** | **Tauri v2**, **Rust**, `tao`, WebView2 / Native WebView | Thay thế Electron, giảm ~90% RAM; xử lý File I/O, mã hóa, extract metadata bằng Rust. Có `tauri-plugin-webview-upgrade` (Kotlin) cho Android. |
| **Windows Shell** | **Rust COM DLL** (`extensions/windows-thumbnail`) | Thay icon file EPUB thành ảnh bìa thật ngay trong Windows Explorer. |
| **Ebook Rendering Engine** | **foliate-js** (fork riêng), **PDF.js**, **zip.js**, **fflate**, **Jieba** | Render đa định dạng ebook; Jieba dùng tách từ tiếng Trung; giải nén zip hiệu năng cao. |
| **Platform Abstraction** | `AppService` (`NativeAppService` / `WebAppService`) | Lớp trừu tượng hóa giúp cùng 1 UI React gọi API native trên Tauri hoặc fallback trên Web. |
| **Local Database** | **SQLite / LibSQL / Turso** (`tauri-plugin-turso` + Drizzle ORM), IndexedDB (Web) | Offline-first, hỗ trợ mã hóa và đồng bộ đám mây. |
| **Web Hosting & Edge** | **OpenNext (`@opennextjs/cloudflare`)**, **Cloudflare Workers** (`workers/send-email`) | Triển khai Web App + API routes + Email-to-Readest trên hạ tầng Edge Cloudflare. |
| **Cloud Backend & Storage** | **Supabase** (Auth + PostgreSQL), **S3 / Cloudflare R2** | Quản lý xác thực, dữ liệu đồng bộ và lưu trữ file sách. |
| **External Integrations** | **Stripe**, Apple/Google IAP, DeepL/Azure/Google/Yandex, Edge TTS, OpenAI/Ollama, Hardcover GraphQL, Readwise, LocalSend | Thiết kế theo **Adapter Pattern** cho phép hoán đổi nhà cung cấp TTS, dịch thuật, lưu trữ và AI linh hoạt. |
