import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { chapterSchema, fillSentenceSpans, manifestSchema, toBookSummary, type BookManifest } from "@readixy/content-schema";
import { matchesQuery, type ContentSource } from "./content-source";

/**
 * Nguồn "thư mục": đọc sách song ngữ đúng layout export (`<dir>/<book_id>/manifest.json`,
 * `chapters/<i>.json`) từ ổ đĩa. Dùng để xem trước output của converter/pipeline trước khi
 * đẩy lên R2 — chạy với `CONTENT_SOURCE=dir CONTENT_DIR=/đường/dẫn next dev`.
 * Chỉ dành cho Node (dev/preview), không dùng trên Workers.
 * Từ điển: lấy từ nguồn mẫu (fallback) — từ điển thật nằm trong D1.
 */
export function createDirSource(dir: string, fallback: ContentSource): ContentSource {
  let manifests: Promise<Map<string, BookManifest>> | undefined;

  async function loadManifests(): Promise<Map<string, BookManifest>> {
    const map = new Map<string, BookManifest>();
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      try {
        const raw = JSON.parse(await readFile(path.join(dir, entry.name, "manifest.json"), "utf8"));
        const m = manifestSchema.parse(raw);
        map.set(m.book_id, m);
      } catch (err) {
        // thư mục không phải sách, hoặc manifest hỏng → bỏ qua nhưng báo ra log
        console.warn(`[dir-source] bỏ qua ${entry.name}: ${(err as Error).message}`);
      }
    }
    return map;
  }
  // Đọc lại mỗi lần ở dev để chạy converter xong là thấy ngay; production không dùng nguồn này.
  const all = () => (process.env.NODE_ENV === "production" ? (manifests ??= loadManifests()) : loadManifests());

  return {
    async listCatalog(query) {
      const list = [...(await all()).values()].map((m) => toBookSummary(m)).filter((b) => matchesQuery(b, query));
      const offset = query.offset ?? 0;
      return list.slice(offset, offset + (query.limit ?? 50));
    },
    async getManifest(bookId) {
      return (await all()).get(bookId) ?? null;
    },
    async getChapter(bookId, index) {
      const ref = (await all()).get(bookId)?.chapters.find((c) => c.index === index);
      if (!ref) return null;
      const raw = JSON.parse(await readFile(path.join(dir, bookId, ref.path), "utf8"));
      const chapter = chapterSchema.parse(raw);
      return { ...chapter, paragraphs: fillSentenceSpans(chapter.paragraphs) };
    },
    getDictionaryBundle: () => fallback.getDictionaryBundle(),
    lookupWord: (word) => fallback.lookupWord(word),
  };
}
