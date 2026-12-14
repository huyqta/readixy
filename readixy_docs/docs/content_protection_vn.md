# Bảo vệ nội dung khỏi bị cào (scraping)

> Yêu cầu: không đưa file R2 thẳng ra internet; tránh tool cào lấy toàn bộ dữ liệu.

## 1. Thực tế cần chấp nhận

Nội dung **hiển thị cho người đọc** thì không thể chặn tuyệt đối: một trình duyệt tự động có thể đọc như
người thật. Vì vậy có hai mục tiêu khác nhau:

| Mục tiêu | Mức đạt được |
|---|---|
| Không ai tải được **file gốc** (bản dịch, EPUB, JSON pipeline, bundle) | **Tuyệt đối**, nếu bucket private (mục 3) |
| Không ai **cào hàng loạt qua app** | Không tuyệt đối. Mục tiêu: chậm và đắt đến mức không đáng làm |

## 2. Các lớp bảo vệ trong code

| Lớp | Chặn được | Ở đâu |
|---|---|---|
| R2 chỉ đọc qua binding của Worker; không có URL public tới bucket | Tải file gốc | `cloudflare-source.ts` |
| Ảnh bìa tra theo **mã sách** (`/api/covers/<bookId>`), key lấy từ D1 | Dùng route ảnh để đọc file khác trong bucket | `app/api/covers/[bookId]` |
| **Phiên đọc** ký HMAC, cookie HttpOnly + SameSite=Strict, hạn 7 ngày | Script gọi thẳng API (`curl`, Python) | `lib/server/guard.ts` |
| Từ chối request có `Sec-Fetch-Site` khác `same-origin` hoặc `Origin` lạ | Trang khác nhúng hoặc gọi API | như trên |
| Giới hạn **60 request/phút/phiên**, **300/phút/IP** | Tải dồn dập | binding `RL_SESSION`, `RL_IP` |
| Hạn mức **300 chương/ngày/phiên**, **3.000/ngày/IP**; **50 phiên mới/ngày/IP** | Cào chậm kéo dài nhiều ngày; đổi phiên liên tục | D1 `access_quota` |
| `Cache-Control: private` cho nội dung, `X-Robots-Tag: noindex`, `robots.txt` chặn `/api/` | Cache dùng chung giữ bản sao; bot công cụ tìm kiếm | `lib/server/http.ts`, `app/robots.ts` |
| Chỉ có API **từng chương**, không có API tải cả cuốn | Lấy cả cuốn trong một request | thiết kế API |

Ước lượng: với 40.000 cuốn, mỗi cuốn khoảng 20 chương, tức khoảng 800.000 chương, một IP cần khoảng **270 ngày**
để cào hết. Muốn làm trong một ngày thì cần khoảng 270 IP khác nhau và mỗi IP phải vượt qua giới hạn phiên.
Một người đọc thật dùng khoảng 30–50 chương/ngày, nên các hạn mức trên dư nhiều lần. Có thể chỉnh qua biến môi trường
`QUOTA_CHAPTERS_PER_SESSION_DAY`, `QUOTA_CHAPTERS_PER_IP_DAY`, `QUOTA_SESSIONS_PER_IP_DAY`.

IP **không được lưu nguyên dạng**: bộ đếm dùng bản băm HMAC của IP.

## 3. Việc bạn cần làm trên Cloudflare (code không làm thay được)

1. **R2 → bucket sách → Settings**
   - *Public Development URL* (`r2.dev`): **Disabled**.
   - *Custom Domains*: **không gắn domain nào**. Gắn domain là mở cả bucket ra internet.
   - CORS: không cần rule nào.
2. **R2 API token** cho script chuyển đổi (`pnpm convert:r2`): tạo token *Object Read & Write* **chỉ cho bucket này**,
   giữ trên máy chạy script, không commit, không dán vào chat.
3. **Bí mật ký phiên**: `wrangler secret put READER_SESSION_SECRET` (chuỗi ngẫu nhiên ≥ 32 ký tự, ví dụ `openssl rand -base64 48`).
   Thiếu bí mật này thì API nội dung trả lỗi 500 thay vì chạy không bảo vệ.
4. **D1**: `wrangler d1 execute learnixy-reader --remote --file apps/web/d1/catalog-migrations/0002_access_quota.sql`.
   Nếu chưa chạy, hạn mức ngày tạm bỏ qua (có log lỗi) chứ không chặn người đọc.
5. **Security → Bots**: bật *Bot Fight Mode* (gói Free) hoặc *Super Bot Fight Mode* (Pro trở lên). Lớp này chặn
   trình duyệt tự động tốt hơn code của app.
6. (Tuỳ chọn) **WAF → Rate limiting rules** cho đường dẫn `/api/books/*`: đếm ở toàn mạng Cloudflare, chính xác hơn
   binding (binding đếm riêng từng PoP).

## 4. Giới hạn còn lại và bước tiếp theo

- **Proxy dân dụng xoay vòng IP** vẫn vượt được hạn mức theo IP, nhưng tốn tiền theo GB/IP. Lớp mạnh nhất là
  **bắt đăng nhập kèm hạn mức theo tài khoản** (cùng lúc với paywall, M3): nội dung sau chương 3 chỉ trả cho tài khoản,
  có hạn mức theo ngày, nên lộ tài khoản nào thì khoá tài khoản đó.
- **Turnstile** (CAPTCHA vô hình của Cloudflare) khi cấp phiên: chặn trình duyệt headless rẻ tiền. Có thể thêm vào `issue()`.
- Paywall hiện **chưa** được áp phía server. Khi có tài khoản, kiểm tra quyền ngay trong `check()`.
- Người đọc thật vẫn sao chép được nội dung đang đọc. Đây là giới hạn của mọi app đọc sách trên web.
