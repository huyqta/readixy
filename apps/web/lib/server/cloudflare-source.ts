import {
  chapterSchema,
  fillSentenceSpans,
  manifestSchema,
  type BookManifest,
  type BookSummary,
  type CefrLevel,
  type Chapter,
  type DictEntry,
} from "@readixy/content-schema";
import { categoriesFromMetadata } from "../categories";
import type { ContentSource } from "./content-source";
import { epubIndexSchema, indexToManifest, spineChapters, type EpubIndex } from "./epub/book-index";
import { xhtmlToParagraphs } from "./epub/xhtml";
import { buildEpubIndex } from "./epub/zip-index";
import { readZipEntry } from "./epub/zip-range";
import { groupRows, rowsToEntry, type OxfordRow } from "./oxford-dict";

/**
 * Nguồn dữ liệu thật:
 *  - CATALOG_DB (D1 "learnixy-reader"): bảng books + book_metadata
 *  - BOOKS (R2): JSON song ngữ (phương án A1, ưu tiên) tại `<bilingual_key>/manifest.json` + `chapters/*.json`;
 *    sách chưa xuất song ngữ thì đọc EPUB bản dịch + file index (offset từng entry trong zip)
 *  - DICT_DB (D1 "vocabulary"): bảng vocabulary_oxford
 */

type Row = Record<string, unknown>;
interface D1Stmt {
  bind(...v: unknown[]): D1Stmt;
  all<T = Row>(): Promise<{ results: T[] }>;
  first<T = Row>(): Promise<T | null>;
}
interface D1Like {
  prepare(sql: string): D1Stmt;
}
interface R2Body {
  arrayBuffer(): Promise<ArrayBuffer>;
  json<T>(): Promise<T>;
}
interface R2Like {
  get(key: string, options?: { range?: { offset: number; length: number } }): Promise<R2Body | null>;
  head?(key: string): Promise<{ size: number } | null>;
}
export interface CloudflareBindings {
  BOOKS: R2Like;
  CATALOG_DB: D1Like;
  DICT_DB: D1Like;
}

/**
 * ⚠️ GIẢ ĐỊNH: key của file index trên R2. Mẫu bạn gửi tên "…pg11.index.json" nhưng chưa rõ key thật,
 * nên thử lần lượt các mẫu dưới đây (mỗi lần trượt chỉ tốn 1 lệnh R2 get). Biết key thật thì giữ 1 dòng.
 */
export const INDEX_KEY_CANDIDATES = (bookId: string, epubKey: string) => [
  `${epubKey}.index.json`,
  `${epubKey.replace(/\.epub$/i, "")}.index.json`,
  `${bookId}/index.json`,
];

const CATALOG_COLUMNS = `b.id, b.title, b.author, b.language, b.has_vi, b.gutenberg_en_id, b.chapter_count,
  b.cover_key, b.epub_key, b.bilingual_key, m.alternate_title, m.reading_level, m.summary, m.translator, m.loc_class, m.subjects_json`;

const CATALOG_SQL = `SELECT ${CATALOG_COLUMNS}
  FROM books b LEFT JOIN book_metadata m ON m.book_id = b.id
  WHERE (b.bilingual_key IS NOT NULL OR (b.epub_key IS NOT NULL AND b.epub_key NOT LIKE 'http%'))
    AND (?1 IS NULL OR b.title LIKE ?1 OR b.author LIKE ?1 OR m.alternate_title LIKE ?1)
    AND (?2 IS NULL OR m.reading_level = ?2)
  ORDER BY b.created_at DESC
  LIMIT ?3 OFFSET ?4`;

const BOOK_SQL = `SELECT ${CATALOG_COLUMNS} FROM books b LEFT JOIN book_metadata m ON m.book_id = b.id WHERE b.id = ?1`;

const DICT_COLUMNS = "word, pos, level, ipa, example, definition_json, mw_learner_definition_json";
/** Bundle tải về máy: chỉ Oxford 3000/5000 (~5.000 từ); từ khác tra qua lookup. */
const DICT_BUNDLE_SQL = `SELECT ${DICT_COLUMNS} FROM vocabulary_oxford WHERE is_ox5000 = 1 OR is_ox3000 = 1 ORDER BY word`;
const DICT_LOOKUP_SQL = `SELECT ${DICT_COLUMNS} FROM vocabulary_oxford WHERE lower(word) = ?1`;

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const CEFR = /^(A1|A2|B1|B2|C1|C2)$/;

/** URL ảnh bìa theo mã sách — không lộ key R2; route tự tra cover_key trong D1. */
export function coverUrl(bookId: unknown, coverKey: unknown): string | undefined {
  return str(coverKey) ? `/api/covers/${encodeURIComponent(String(bookId))}` : undefined;
}

export const COVER_KEY_SQL = "SELECT cover_key FROM books WHERE id = ?1";

export function mapCatalogRow(r: Row): BookSummary {
  const lang = str(r.language) ?? "vi";
  const level = str(r.reading_level)?.toUpperCase();
  return {
    bookId: String(r.id),
    title: lang === "en" ? { en: String(r.title) } : { vi: String(r.title), en: str(r.alternate_title) },
    author: str(r.author),
    cefrLevel: level && CEFR.test(level) ? (level as CefrLevel) : undefined,
    categories: categoriesFromMetadata(str(r.loc_class), str(r.subjects_json)),
    chapterCount: Number(r.chapter_count ?? 0),
    coverUrl: coverUrl(r.id, r.cover_key),
    hasTranslation: Number(r.has_vi ?? 0) === 1,
    // Có JSON song ngữ (A1) thì mới đọc song ngữ / tra từ được.
    hasEnglish: lang === "en" || Boolean(str(r.bilingual_key)),
  };
}

/** Cache trong isolate: index sách ít đổi, giữ tối đa 200 cuốn gần nhất. */
class Lru<V> {
  private map = new Map<string, V>();
  constructor(private max: number) {}
  get(k: string) {
    const v = this.map.get(k);
    if (v !== undefined) {
      this.map.delete(k);
      this.map.set(k, v);
    }
    return v;
  }
  set(k: string, v: V) {
    this.map.delete(k);
    this.map.set(k, v);
    if (this.map.size > this.max) this.map.delete(this.map.keys().next().value!);
  }
}

export function createCloudflareSource(env: CloudflareBindings): ContentSource {
  type Loaded =
    | { kind: "bilingual"; row: Row; prefix: string; manifest: BookManifest }
    | { kind: "epub"; row: Row; index: EpubIndex };
  const cache = new Lru<Loaded>(200);

  async function loadBilingual(row: Row, prefix: string): Promise<Loaded | null> {
    const obj = await env.BOOKS.get(`${prefix}/manifest.json`);
    if (!obj) return null; // D1 đã đánh dấu nhưng file chưa lên R2 → dùng EPUB
    const manifest = manifestSchema.parse(await obj.json());
    // Converter đặt book_id theo số Gutenberg (pg11 → "11"); D1 có thể dùng id khác.
    // Chấp nhận khớp books.id HOẶC gutenberg_en_id, rồi chuẩn hoá về books.id cho client.
    const ids = [String(row.id), str(String(row.gutenberg_en_id ?? ""))].filter(Boolean);
    if (!ids.includes(manifest.book_id)) {
      throw new Error(`manifest tại ${prefix} có book_id=${manifest.book_id}, không khớp D1 (id=${ids.join(" / gutenberg_en_id=")})`);
    }
    manifest.book_id = String(row.id);
    return { kind: "bilingual", row, prefix, manifest };
  }

  async function loadEpub(row: Row): Promise<Loaded | null> {
    const bookId = String(row.id);
    const epubKey = str(row.epub_key);
    if (!epubKey || /^https?:\/\//i.test(epubKey)) return null;

    for (const key of INDEX_KEY_CANDIDATES(bookId, epubKey)) {
      const obj = await env.BOOKS.get(key);
      if (obj) return { kind: "epub", row, index: epubIndexSchema.parse(await obj.json()) };
    }

    // Chưa có file .index.json dựng sẵn trên R2 → đọc trực tiếp Central Directory + OPF từ EPUB.
    if (env.BOOKS.head) {
      const meta = await env.BOOKS.head(epubKey);
      if (!meta) return null;
      const index = await buildEpubIndex(bookId, epubKey, meta.size, async (offset, length) => {
        const obj = await env.BOOKS.get(epubKey, { range: { offset, length } });
        return obj ? new Uint8Array(await obj.arrayBuffer()) : null;
      });
      return { kind: "epub", row, index };
    }

    const full = await env.BOOKS.get(epubKey);
    if (!full) return null;
    const bytes = new Uint8Array(await full.arrayBuffer());
    const index = await buildEpubIndex(bookId, epubKey, bytes.byteLength, async (offset, length) =>
      bytes.subarray(offset, Math.min(bytes.byteLength, offset + length)),
    );
    return { kind: "epub", row, index };
  }

  async function loadBook(bookId: string): Promise<Loaded | null> {
    const hit = cache.get(bookId);
    if (hit) return hit;
    const row = await env.CATALOG_DB.prepare(BOOK_SQL).bind(bookId).first();
    if (!row) return null;
    const prefix = str(row.bilingual_key)?.replace(/\/+$/, "");
    const value = (prefix && (await loadBilingual(row, prefix))) || (await loadEpub(row));
    if (!value) return null;
    cache.set(bookId, value);
    return value;
  }

  return {
    async listCatalog({ q, level, category, limit = 50, offset = 0 }) {
      const { results } = await env.CATALOG_DB.prepare(CATALOG_SQL)
        .bind(q ? `%${q}%` : null, level ?? null, category ? 500 : limit, category ? 0 : offset)
        .all();
      const mapped = results.map(mapCatalogRow);
      if (!category) return mapped;
      return mapped.filter((b) => b.categories.includes(category)).slice(offset, offset + limit);
    },

    async getManifest(bookId) {
      const book = await loadBook(bookId);
      if (!book) return null;
      const { row } = book;
      if (book.kind === "bilingual") {
        // Manifest của pipeline là chuẩn cho nội dung; D1 bổ sung thông tin còn thiếu.
        const m = book.manifest;
        return {
          ...m,
          author: m.author ?? str(row.author),
          summary: m.summary ?? str(row.summary),
          title: { vi: m.title.vi ?? str(row.title), en: m.title.en ?? str(row.alternate_title) },
        };
      }
      const { index } = book;
      const gid = Number(row.gutenberg_en_id);
      return indexToManifest(index, {
        titleVi: str(row.title),
        titleEn: str(row.alternate_title),
        author: str(row.author),
        summary: str(row.summary),
        translator: str(row.translator),
        gutenbergId: Number.isInteger(gid) && gid > 0 ? gid : undefined,
      });
    },

    async getChapter(bookId, i): Promise<Chapter | null> {
      const book = await loadBook(bookId);
      if (!book) return null;
      if (book.kind === "bilingual") {
        const ref = book.manifest.chapters[i];
        if (!ref) return null;
        const obj = await env.BOOKS.get(`${book.prefix}/${ref.path}`);
        if (!obj) throw new Error(`Thiếu file chương ${book.prefix}/${ref.path}`);
        const chapter = chapterSchema.parse(await obj.json());
        return { ...chapter, book_id: bookId, paragraphs: fillSentenceSpans(chapter.paragraphs) };
      }
      const { index } = book;
      const ch = spineChapters(index)[i];
      if (!ch) return null;
      const bytes = await readZipEntry(async (offset, length) => {
        const obj = await env.BOOKS.get(index.epubKey, { range: { offset, length } });
        return obj ? new Uint8Array(await obj.arrayBuffer()) : null;
      }, index.entries[ch.href]);
      const lang = index.metadata.language?.toLowerCase().startsWith("en") ? "en" : "vi";
      const paragraphs = xhtmlToParagraphs(new TextDecoder().decode(bytes), {
        lang,
        idPrefix: `s${ch.spineIndex}`,
        dropLeadingHeading: ch.title,
      });
      // Chương rỗng (vd. trang tiêu đề chỉ có ảnh) vẫn hiển thị được
      if (!paragraphs.length) paragraphs.push({ id: `s${ch.spineIndex}p1`, type: "separator" });
      return chapterSchema.parse({ schema_version: 1, book_id: bookId, index: i, paragraphs });
    },

    async getDictionaryBundle() {
      const { results } = await env.DICT_DB.prepare(DICT_BUNDLE_SQL).all<OxfordRow>();
      const entries = groupRows(results);
      return { version: `oxford-${entries.length}-${entries.at(-1)?.headword ?? ""}`, entries };
    },

    async lookupWord(word): Promise<DictEntry | null> {
      const { results } = await env.DICT_DB.prepare(DICT_LOOKUP_SQL).bind(word.toLowerCase().trim()).all<OxfordRow>();
      return rowsToEntry(results);
    },
  };
}
