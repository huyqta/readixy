-- Tài khoản Google, tủ sách cá nhân, tiến độ đọc và từ vựng FSRS đồng bộ đa thiết bị.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT,
  avatar_url TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS user_books (
  user_id TEXT NOT NULL,
  book_id TEXT NOT NULL,
  shelf TEXT NOT NULL DEFAULT 'want',
  is_favorite INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, book_id)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS user_progress (
  user_id TEXT NOT NULL,
  book_id TEXT NOT NULL,
  chapter_index INTEGER NOT NULL,
  paragraph_id TEXT NOT NULL,
  percent REAL NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, book_id)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS user_vocab (
  user_id TEXT NOT NULL,
  id TEXT NOT NULL,
  lemma TEXT NOT NULL,
  word TEXT NOT NULL,
  forms_json TEXT NOT NULL,
  ipa TEXT,
  pos TEXT,
  cefr TEXT,
  meaning_vi TEXT,
  meaning_en TEXT,
  context_sentence TEXT,
  book_id TEXT,
  chapter_index INTEGER,
  paragraph_id TEXT,
  fsrs_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, id)
) WITHOUT ROWID;
