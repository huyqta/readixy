import { db } from "./db";

/** % đọc của cả sách: mỗi chương nặng như nhau, vị trí đoạn tính trong chương. */
export function computePercent(chapterIndex: number, chapterCount: number, paraIndex: number, paraCount: number): number {
  if (chapterCount <= 0) return 0;
  const within = paraCount > 1 ? paraIndex / (paraCount - 1) : 1;
  return Math.min(100, Math.max(0, ((chapterIndex + within) / chapterCount) * 100));
}

export function saveProgress(bookId: string, chapterIndex: number, paragraphId: string, percent: number) {
  return db.progress.put({ bookId, chapterIndex, paragraphId, percent, updatedAt: Date.now() });
}
