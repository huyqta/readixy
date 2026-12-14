import {
  chapterSchema,
  dictBundleSchema,
  manifestSchema,
  toBookSummary,
  type BookManifest,
  type BookSummary,
  type CefrLevel,
  type Chapter,
  type DictBundle,
  type DictEntry,
} from "@readixy/content-schema";

/**
 * Lớp adapter duy nhất giữa app và kho nội dung.
 * UI và API route chỉ phụ thuộc interface này; đổi nguồn dữ liệu không phải sửa UI.
 */
export interface CatalogQuery {
  q?: string;
  level?: CefrLevel;
  limit?: number;
  offset?: number;
}

export interface ContentSource {
  listCatalog(query: CatalogQuery): Promise<BookSummary[]>;
  getManifest(bookId: string): Promise<BookManifest | null>;
  getChapter(bookId: string, index: number): Promise<Chapter | null>;
  getDictionaryBundle(): Promise<DictBundle>;
  lookupWord(word: string): Promise<DictEntry | null>;
}

export function matchesQuery(b: BookSummary, { q, level }: CatalogQuery): boolean {
  if (level && b.cefrLevel !== level) return false;
  if (!q) return true;
  const needle = q.trim().toLowerCase();
  return [b.title.en, b.title.vi, b.author].some((s) => s?.toLowerCase().includes(needle));
}

/* ---------- Nguồn mẫu: dữ liệu đóng gói sẵn trong bundle (dev, test, demo) ---------- */

import aesopManifest from "../../../../samples/books/aesop-fables-sample/manifest.json";
import aesop0 from "../../../../samples/books/aesop-fables-sample/chapters/0.json";
import aesop1 from "../../../../samples/books/aesop-fables-sample/chapters/1.json";
import aesop2 from "../../../../samples/books/aesop-fables-sample/chapters/2.json";
import ppManifest from "../../../../samples/books/pride-and-prejudice-sample/manifest.json";
import pp0 from "../../../../samples/books/pride-and-prejudice-sample/chapters/0.json";
import sampleDict from "../../../../samples/dictionary/en-vi.json";

const SAMPLE_BOOKS: Record<string, { manifest: unknown; chapters: unknown[] }> = {
  "aesop-fables-sample": { manifest: aesopManifest, chapters: [aesop0, aesop1, aesop2] },
  "pride-and-prejudice-sample": { manifest: ppManifest, chapters: [pp0] },
};

function buildDictIndex(bundle: DictBundle): Map<string, DictEntry> {
  const index = new Map<string, DictEntry>();
  for (const e of bundle.entries) {
    index.set(e.headword, e);
    for (const f of e.forms) if (!index.has(f)) index.set(f, e);
  }
  return index;
}

export function createSampleSource(): ContentSource {
  const dict = dictBundleSchema.parse(sampleDict);
  const dictIndex = buildDictIndex(dict);
  const manifests = Object.fromEntries(
    Object.entries(SAMPLE_BOOKS).map(([id, b]) => [id, manifestSchema.parse(b.manifest)]),
  );
  return {
    async listCatalog(query) {
      const all = Object.values(manifests).map((m) => toBookSummary(m)).filter((b) => matchesQuery(b, query));
      const offset = query.offset ?? 0;
      return all.slice(offset, offset + (query.limit ?? 50));
    },
    async getManifest(bookId) {
      return manifests[bookId] ?? null;
    },
    async getChapter(bookId, index) {
      const raw = SAMPLE_BOOKS[bookId]?.chapters[index];
      return raw ? chapterSchema.parse(raw) : null;
    },
    async getDictionaryBundle() {
      return dict;
    },
    async lookupWord(word) {
      return dictIndex.get(word.toLowerCase()) ?? null;
    },
  };
}

/* ---------- Nguồn Cloudflare: sách trên R2, catalog + từ điển trên D1 ---------- */

/**
 * ⚠️ Giả định về schema D1 & đường dẫn R2 — CẦN ĐỐI CHIẾU với pipeline thật.
 * Toàn bộ phần phụ thuộc schema nằm trong 3 hằng số / hàm dưới đây.
 */
const R2_BOOK_PREFIX = "books";
const CATALOG_SQL = `
  SELECT book_id, title_en, title_vi, author, cefr_level, categories, chapter_count, word_count, cover_url
  FROM books
  WHERE (?1 IS NULL OR cefr_level = ?1)
    AND (?2 IS NULL OR title_en LIKE ?2 OR title_vi LIKE ?2 OR author LIKE ?2)
  ORDER BY title_en
  LIMIT ?3 OFFSET ?4`;
const DICT_SQL = `SELECT headword, cefr, pos, ipa_uk, ipa_us, forms, senses, source FROM dict_entries`;

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" && v.length ? v : undefined);
const jsonArr = <T>(v: unknown): T[] => (typeof v === "string" ? (JSON.parse(v) as T[]) : []);

export function mapCatalogRow(r: Row): BookSummary {
  return {
    bookId: String(r.book_id),
    title: { en: String(r.title_en), vi: str(r.title_vi) },
    author: str(r.author),
    cefrLevel: str(r.cefr_level) as CefrLevel | undefined,
    categories: jsonArr<string>(r.categories),
    chapterCount: Number(r.chapter_count ?? 0),
    wordCount: r.word_count == null ? undefined : Number(r.word_count),
    coverUrl: str(r.cover_url),
    hasTranslation: Boolean(r.title_vi),
  };
}

export function mapDictRow(r: Row): DictEntry {
  return {
    headword: String(r.headword).toLowerCase(),
    cefr: str(r.cefr) as DictEntry["cefr"],
    pos: jsonArr<string>(r.pos),
    ipa: { uk: str(r.ipa_uk), us: str(r.ipa_us) },
    forms: jsonArr<string>(r.forms),
    senses: jsonArr<DictEntry["senses"][number]>(r.senses),
    source: str(r.source),
  };
}

export interface CloudflareBindings {
  BOOKS: { get(key: string): Promise<{ json<T>(): Promise<T> } | null> };
  CONTENT_DB: {
    prepare(sql: string): {
      bind(...v: unknown[]): { all<T = Row>(): Promise<{ results: T[] }>; first<T = Row>(): Promise<T | null> };
      all<T = Row>(): Promise<{ results: T[] }>;
    };
  };
}

export function createCloudflareSource(env: CloudflareBindings): ContentSource {
  const readJson = async (key: string) => (await env.BOOKS.get(key))?.json<unknown>() ?? null;
  return {
    async listCatalog({ q, level, limit = 50, offset = 0 }) {
      const { results } = await env.CONTENT_DB.prepare(CATALOG_SQL)
        .bind(level ?? null, q ? `%${q}%` : null, limit, offset)
        .all();
      return results.map(mapCatalogRow);
    },
    async getManifest(bookId) {
      const raw = await readJson(`${R2_BOOK_PREFIX}/${bookId}/manifest.json`);
      return raw ? manifestSchema.parse(raw) : null;
    },
    async getChapter(bookId, index) {
      const raw = await readJson(`${R2_BOOK_PREFIX}/${bookId}/chapters/${index}.json`);
      return raw ? chapterSchema.parse(raw) : null;
    },
    async getDictionaryBundle() {
      const { results } = await env.CONTENT_DB.prepare(DICT_SQL).all();
      return { version: `d1-${results.length}`, entries: results.map(mapDictRow) };
    },
    async lookupWord(word) {
      const w = word.toLowerCase();
      const row = await env.CONTENT_DB.prepare(
        `${DICT_SQL} WHERE headword = ?1 OR EXISTS (SELECT 1 FROM json_each(forms) WHERE value = ?1) LIMIT 1`,
      )
        .bind(w)
        .first();
      return row ? mapDictRow(row) : null;
    },
  };
}

/* ---------- Chọn nguồn theo biến môi trường CONTENT_SOURCE ---------- */

let sample: ContentSource | undefined;

export async function getContentSource(): Promise<ContentSource> {
  if ((process.env.CONTENT_SOURCE ?? "sample") !== "cloudflare") return (sample ??= createSampleSource());
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env } = await getCloudflareContext({ async: true });
  return createCloudflareSource(env as unknown as CloudflareBindings);
}
