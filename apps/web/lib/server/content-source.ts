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
  category?: string;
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

export function matchesQuery(b: BookSummary, { q, level, category }: CatalogQuery): boolean {
  if (level && b.cefrLevel !== level) return false;
  if (category && !b.categories.includes(category)) return false;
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
import viOnlyManifest from "../../../../samples/books/vi-only-sample/manifest.json";
import viOnly0 from "../../../../samples/books/vi-only-sample/chapters/0.json";
import sampleDict from "../../../../samples/dictionary/en-vi.json";

const SAMPLE_BOOKS: Record<string, { manifest: unknown; chapters: unknown[] }> = {
  "aesop-fables-sample": { manifest: aesopManifest, chapters: [aesop0, aesop1, aesop2] },
  "pride-and-prejudice-sample": { manifest: ppManifest, chapters: [pp0] },
  "vi-only-sample": { manifest: viOnlyManifest, chapters: [viOnly0] },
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

/* ---------- Chọn nguồn theo biến môi trường CONTENT_SOURCE ---------- */

let sample: ContentSource | undefined;
let dirSource: ContentSource | undefined;

/** sample (mặc định) | dir (xem trước output converter, cần CONTENT_DIR) | cloudflare (D1 + R2) */
export async function getContentSource(): Promise<ContentSource> {
  const kind = process.env.CONTENT_SOURCE ?? "sample";
  if (kind === "dir") {
    const dir = process.env.CONTENT_DIR;
    if (!dir) throw new Error("CONTENT_SOURCE=dir cần biến CONTENT_DIR trỏ tới thư mục chứa <book_id>/manifest.json");
    const { createDirSource } = await import("./dir-source");
    return (dirSource ??= createDirSource(dir, (sample ??= createSampleSource())));
  }
  if (kind !== "cloudflare") return (sample ??= createSampleSource());
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env } = await getCloudflareContext({ async: true });
  const { createCloudflareSource } = await import("./cloudflare-source");
  return createCloudflareSource(env as unknown as import("./cloudflare-source").CloudflareBindings);
}
