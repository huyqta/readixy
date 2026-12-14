-- Readixy: đánh dấu sách đã có JSON song ngữ (phương án A1) trên R2.
-- bilingual_key = tiền tố R2 chứa manifest.json + chapters/*.json, vd. 'bilingual/11'.
-- NULL = chưa xuất song ngữ → app đọc EPUB bản dịch như cũ.
-- Áp dụng: wrangler d1 execute learnixy-reader --remote --file=apps/web/d1/catalog-migrations/0001_add_bilingual_key.sql
ALTER TABLE books ADD COLUMN bilingual_key TEXT;
