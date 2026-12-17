import { manifestSchema, chapterSchema, type BookManifest, type Chapter } from "@readixy/content-schema";
import { apiFetch } from "./api";
import { db } from "./db";

async function fetchJson(url: string): Promise<unknown> {
  const res = await apiFetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

/**
 * Cache-first: trả bản trong IndexedDB ngay (đọc offline được), rồi làm mới ở nền.
 * Chương sách gần như bất biến nên đánh đổi "có thể cũ 1 lần mở" là chấp nhận được.
 */
export async function loadChapter(bookId: string, index: number): Promise<Chapter> {
  const cached = await db.chapters.get([bookId, index]);
  const refresh = fetchJson(`/api/books/${encodeURIComponent(bookId)}/chapters/${index}`).then(async (raw) => {
    const chapter = chapterSchema.parse(raw);
    await db.chapters.put({ bookId, index, chapter, cachedAt: Date.now() });
    return chapter;
  });
  if (cached) {
    refresh.catch(() => {}); // offline: giữ bản cache
    return cached.chapter;
  }
  return refresh;
}

/** Tải trước chương kế tiếp để chuyển chương tức thì. */
export function preloadChapter(bookId: string, index: number): void {
  db.chapters
    .get([bookId, index])
    .then((hit) => (hit ? undefined : loadChapter(bookId, index)))
    .catch(() => {});
}

export async function cacheManifest(manifest: BookManifest): Promise<void> {
  await db.manifests.put({ bookId: manifest.book_id, manifest: manifestSchema.parse(manifest), cachedAt: Date.now() });
}
