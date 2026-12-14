# Bookxie — Toàn Bộ Tính Năng, Kiến Trúc & Công Nghệ

**Website:** [bookxie.com](https://www.bookxie.com/) | **Web App:** [app.bookxie.com](https://app.bookxie.com) | **Google Play:** [Bookxie: eBook & Book Tracker](https://play.google.com/store/apps/details?id=com.bookxie.app) | **Privacy Policy:** [bookxie.com/privacy.html](https://www.bookxie.com/privacy.html)
**Nhà phát triển:** Sandeep Tottadi (Indie / Bootstrapped, ra mắt tháng 6/2026)
**Định vị sản phẩm:** *"Read deeply. Remember everything."* — Ứng dụng đồng hành đọc sách toàn diện (All-in-One Reading Companion), kết hợp trình đọc EPUB + theo dõi sách giấy + học từ vựng AI bằng thuật toán lặp lại ngắt quãng FSRS + bản đồ cảm xúc Book Pulse + xây dựng thói quen/chặn app gây xao nhãng + cộng đồng độc giả.

---

## 1. Nền tảng hỗ trợ & Mô hình kinh doanh

### Nền tảng
- **Đã phát hành:** Android (Google Play), Windows (GitHub Releases), và Web App ([app.bookxie.com](https://app.bookxie.com)).
- **Đang mở rộng:** iOS / iPadOS / macOS (đang mở danh sách chờ / Coming soon).
- **Đồng bộ đa thiết bị:** Tuyên bố độ trễ đồng bộ dưới 1 giây (`< 1s sync latency`), mã hóa trên đường truyền (encrypted in transit), hỗ trợ đọc & ôn tập hoàn toàn offline.

### Mô hình kinh doanh
- **Freemium + Gói Pro:** Tải và dùng miễn phí các tính năng cốt lõi; gói **Pro** mở khóa các tính năng nâng cao (cho dùng thử miễn phí 7 ngày, không cần thẻ tín dụng, hủy bất kỳ lúc nào).
- **Cổng thanh toán & Quản lý gói:** Sử dụng **RevenueCat** (tích hợp In-App Purchases).

---

## 2. Danh mục toàn bộ tính năng (Features)

### 2.1. Thư viện 3D & Theo dõi sách giấy lẫn Ebook
- **Kệ sách 3D trực quan:** Hiển thị sách trên kệ 3D đẹp mắt, cho phép chuyển đổi giữa **Spine View** (xem gáy sách như tủ sách thật) và **Cover View** (xem bìa sách).
- **Quản lý danh mục linh hoạt:** Tạo kệ sách tùy chỉnh (Custom Shelves), theo dõi sách đang đọc (Currently Reading), danh sách muốn đọc (Want to Read Next) và sách đã hoàn thành.
- **Hỗ trợ cả sách giấy (Physical Book Tracker):** Không chỉ đọc ebook, người dùng có thể theo dõi tiến độ, thời gian đọc, cảm xúc và trích dẫn cho cả sách giấy truyền thống trong cùng một không gian.

### 2.2. Trình đọc Ebook tối giản (Distraction-Free Reader)
- **Định dạng hỗ trợ:** Hỗ trợ nhập mọi file **EPUB không DRM** từ thiết bị (trang tính năng trên website cũng đề cập hỗ trợ EPUB, PDF, DOCX, TXT; phần FAQ xác nhận EPUB là định dạng chuẩn cốt lõi và các định dạng bổ sung đang tiếp tục mở rộng trên lộ trình).
- **Trải nghiệm đọc & Kiểu chữ:**
  - Hiệu ứng lật trang mượt mà (smooth page-turning animations).
  - Font chữ Serif & Sans-serif, hỗ trợ **custom fonts**.
  - 5 theme màu đọc sách (bao gồm Light, Sepia, Night/Dark).
  - Tùy chỉnh chi tiết cỡ chữ, giãn dòng (spacing) và lề trang (margins).

### 2.3. Book Pulse — Bản đồ cảm xúc sách (Signature Feature)
- **Phản ứng cảm xúc theo chương:** Khi đọc đến đoạn hay hoặc kết thúc chương, người dùng thả biểu tượng cảm xúc (emoji reactions như 🤯, 😭, 😍, 😂...).
- **Trực quan hóa hành trình cảm xúc:** Bookxie tự động vẽ một **đường cong trực quan (winding path)** xuyên suốt cuốn sách dựa trên cảm xúc thực tế của người đọc — ví dụ: chương gây sốc/bất ngờ tạo hình số 8 kịch tính, chương buồn có đường cong rũ xuống.
- **Chia sẻ & So sánh:** Bản đồ Book Pulse mang dấu ấn cá nhân duy nhất cho mỗi người đọc, có thể xuất và **chia sẻ chỉ với 1 chạm** dưới dạng ảnh thẻ đẹp mắt (image card) hoặc đem so sánh với bản đồ cảm xúc của độc giả khác.

### 2.4. Học từ vựng AI + Lặp lại ngắt quãng FSRS (Signature Feature)
- **Tra từ tức thì không rời trang:** Chạm vào bất kỳ từ nào khi đang đọc để xem ngay định nghĩa, phát âm, bản dịch (Google Translate) và câu ngữ cảnh trên trang đang đọc.
- **Thẻ ghi nhớ làm giàu bằng Gemini AI:** Bấm **Learn** để lưu từ thành flashcard. **Google Gemini AI** tự động tạo nội dung thẻ chuyên sâu gồm:
  - Định nghĩa chuẩn theo ngữ cảnh.
  - Câu ví dụ & từ liên quan (related words).
  - **Memory Hook (mẹo gợi nhớ)** gắn liền với đúng cuốn sách và chương mà người dùng đã gặp từ đó.
- **Thuật toán FSRS tích hợp sẵn:** Áp dụng **FSRS** (Free Spaced Repetition Scheduler — thuật toán khoa học hiện đại tương tự Anki) tự động lên lịch ôn tập vào đúng thời điểm trước khi quên để đưa từ vựng vào trí nhớ dài hạn.
- **Memory Highlight (Đánh dấu từ vựng đã học):** Các từ vựng đã học trước đó sẽ **tự động phát sáng màu xanh lá cây (glow green)** ngay trên trang sách khi xuất hiện lại, giúp người đọc thấy rõ vốn từ của mình tăng trưởng theo thời gian thực.

### 2.5. Ghi chú, Highlight & Lưu trích dẫn
- **Tương tác ngay trên đoạn văn:** Highlight đoạn yêu thích, thả emoji reaction, lưu thành Quote (trích dẫn), hoặc viết ghi chú cá nhân (personal note).
- **Gợi nhớ trích dẫn cũ:** Các câu văn hay đã lưu được tự động khơi gợi lại qua widget màn hình chính để tránh bị lãng quên sau khi gấp sách.

### 2.6. AI Insights (Zero Spoilers) & Nghe sách (Audio / TTS)
- **AI Insights, Zero Spoilers:** Giới thiệu trong hành trình tính năng của ứng dụng — cung cấp thông tin phân tích/gợi mở bằng AI mà **không làm lộ nội dung (spoiler)** các chương sau.
- **Listen in Any Voice:** Tính năng nghe sách bằng giọng nói đa dạng tích hợp trực tiếp trong trải nghiệm đọc.

### 2.7. Thói quen đọc, Phân tích & Focus Mode chặn App (Signature Feature)
- **Phân tích đọc sách (Reading Analytics):** Theo dõi thời lượng từng phiên đọc, tổng thời gian đọc theo sách/ngày, tốc độ đọc, số trang/sách hoàn thành, **số từ vựng đã học** và **tỷ lệ ghi nhớ (retention rate)**.
- **Chuỗi ngày & Mục tiêu (Streaks & Goals):**
  - Thiết lập mục tiêu đọc sách năm (annual goal) với giao diện lấp đầy bìa sách theo từng cuốn hoàn thành.
  - Duy trì chuỗi ngày đọc liên tục (Daily Streak) và xem trên **Lịch đọc sách (Reading Calendar)**.
  - **Thông báo thông minh (Smart Notifications):** Nhắc đọc đúng thời điểm, tối đa 1 lần/ngày và tuyệt đối không làm phiền trong giờ yên tĩnh (quiet hours).
- **Focus Mode (Chế độ tập trung — Chặn ứng dụng gây xao nhãng):**
  - Cho phép người dùng chọn danh sách ứng dụng (và URL) gây xao nhãng để **khóa lại** cho đến khi hoàn thành mục tiêu đọc sách trong ngày.
  - Trên Android, sử dụng **Android AccessibilityService API** để phát hiện khi người dùng mở ứng dụng nằm trong danh sách chặn và hiển thị lời nhắc quay lại đọc sách. Chạy hoàn toàn cục bộ trên máy, tắt mặc định và không gửi dữ liệu ra ngoài.

### 2.8. Home Screen Widgets (4 mẫu Widget phong cách Editorial)
Bookxie thiết kế bộ widget tinh gọn ngay trên màn hình chính để tạo "cú hích nhẹ" hằng ngày mà không cần mở app:
1. **Now Reading (`2×1`):** Hiển thị bìa cuốn sách đang đọc và phần trăm tiến độ.
2. **Review Queue (`2×2`):** Hiển thị con số nổi bật số thẻ từ vựng đến hạn ôn tập (VD: "Eleven cards due" — tận dụng 3 phút rảnh rỗi trước khi lên tàu/xe).
3. **Reading Streak (`2×2`):** Hiển thị chuỗi ngày liên tục, số phút đọc hôm nay và biểu đồ cột nhỏ của tuần (tận dụng tâm lý tránh mất chuỗi — loss aversion).
4. **From Your Reading (`4×2`):** Hiển thị lại một câu trích dẫn/đoạn highlight đáng nhớ từ các cuốn sách bạn đã đọc.

### 2.9. Cộng đồng độc giả ("Read Together")
- **Tương tác theo chương:** Đăng cảm nhận/phản ứng theo từng chương sách.
- **Diễn đàn theo từng cuốn sách (Book Forums):** Tạo bài đăng, bình luận, bình chọn (votes) xoay quanh những cuốn sách yêu thích.
- **Mạng xã hội đọc sách:** Theo dõi (Follow) những độc giả có cùng gu đọc, so sánh bản đồ cảm xúc Book Pulse, nhắn tin trực tiếp (Direct Messages / Chat), và tính năng chặn (Block).
- **Bảo vệ người dùng vị thành niên:** Ứng dụng dành cho độ tuổi 12+, yêu cầu nhập năm sinh khi đăng ký để áp dụng cơ chế bảo vệ tự động cho tài khoản vị thành niên (hạn chế tin nhắn trực tiếp và yêu cầu phê duyệt người theo dõi).

### 2.10. Quyền riêng tư & Kiểm soát dữ liệu
- **Không quảng cáo, không theo dõi bên thứ ba:** Không thu thập vị trí, danh bạ, ảnh, micro/camera, Advertising ID hay third-party analytics.
- **Bảo mật nội dung sách với AI:** Không bao giờ gửi toàn bộ nội dung sách, vị trí đọc hay ghi chú lên AI; chỉ gửi đúng 1 từ/cụm từ được lưu kèm câu/đoạn chứa nó và tên sách/chương để Gemini tạo thẻ từ vựng.
- **Xuất & Xóa dữ liệu:** Cho phép xuất toàn bộ dữ liệu cá nhân trực tiếp trong app (`Settings → Account → Export my data`) và hỗ trợ xóa tài khoản vĩnh viễn trong vòng 30 ngày qua email.

---

## 3. Công nghệ & Kiến trúc hệ thống (Tech Stack)

Tổng hợp từ trang chủ [bookxie.com](https://www.bookxie.com/), [Privacy Policy](https://www.bookxie.com/privacy.html), [Google Play](https://play.google.com/store/apps/details?id=com.bookxie.app) và [TrustMRR](https://trustmrr.com/startup/bookxie):

| Lớp hệ thống | Công nghệ sử dụng | Vai trò & Ghi chú kỹ thuật |
| :--- | :--- | :--- |
| **Backend, Auth, Storage & Realtime** | **Supabase** (Auth + PostgreSQL + File Storage + Real-time Sync) | Lưu trữ toàn bộ dữ liệu tài khoản, file EPUB, tiến độ đọc, highlight, thẻ từ vựng, cài đặt và dữ liệu cộng đồng (forum, follow, chat); đồng bộ thời gian thực `< 1s`. |
| **Xác thực người dùng** | **Google Sign-In (OAuth)** | Đăng nhập một chạm, đồng bộ xuyên suốt Android, Windows, Web (và iOS sắp tới). |
| **Cơ sở dữ liệu cục bộ (Offline-First)** | **SQLite** | Lưu cục bộ toàn bộ thư viện, tiến độ, highlight và flashcard ngay trên thiết bị; tự động đồng bộ lên Supabase khi có mạng. |
| **AI & Làm giàu thẻ học** | **Google Generative AI (Gemini API)** | Tạo định nghĩa ngữ cảnh, câu ví dụ, từ liên quan và mẹo gợi nhớ (memory hook) cho từng flashcard; hỗ trợ AI Insights chống spoiler. |
| **Dịch thuật** | **Google Translate** | Dịch nhanh từ hoặc cụm từ khi chạm trong trình đọc. |
| **Thuật toán ghi nhớ** | **FSRS (Free Spaced Repetition Scheduler)** | Tính toán lịch ôn tập thẻ từ vựng tối ưu khoa học ngay trong app (không cần xuất sang Anki). |
| **Thanh toán & Subscription** | **RevenueCat** | Quản lý gói Pro, dùng thử 7 ngày và xác thực doanh thu đa nền tảng. |
| **Tích hợp hệ điều hành (Native APIs)** | **Android AccessibilityService API**, **OS Home Screen Widgets** | Vận hành Focus Mode (chặn app/URL cục bộ) và bộ 4 widget màn hình chính. |

*Lưu ý minh bạch:* Bookxie là sản phẩm mã nguồn đóng (closed-source), nên framework giao diện client cụ thể (Flutter / React Native / Tauri / Capacitor) không được công bố công khai trên website hoặc tài liệu chính thức; toàn bộ các thành phần công nghệ liệt kê trên đây đều được xác thực trực tiếp từ trang chủ, Chính sách quyền riêng tư, Google Play và hồ sơ TrustMRR của Bookxie.
