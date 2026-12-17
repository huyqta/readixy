-- Hạn mức truy cập theo ngày (chống cào nội dung) — xem apps/web/lib/server/guard.ts.
-- k: khoá đếm (id phiên hoặc BẢN BĂM HMAC của IP, không lưu IP gốc); day: ngày UTC YYYY-MM-DD.
CREATE TABLE IF NOT EXISTS access_quota (
  k TEXT NOT NULL,
  day TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (k, day)
) WITHOUT ROWID;
