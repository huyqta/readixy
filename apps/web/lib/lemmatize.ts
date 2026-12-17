type Lemmatizer = typeof import("wink-lemmatizer").default;

/**
 * wink-lemmatizer mang theo danh sách ~80.000 từ. Bundler biến nó thành một biểu thức
 * `b.word=1,b.word2=2,…` khổng lồ: esbuild của OpenNext hết bộ nhớ khi gói worker, và worker
 * thì phình thêm ~1,4 MB. Nó chỉ cần ở trình duyệt (tra từ, Memory Highlight đọc IndexedDB),
 * nên nạp động sau `typeof window` — điều kiện này được thay lúc build nên bản server không có import.
 */
let lemmatizer: Lemmatizer | null = null;
export function setLemmatizer(l: Lemmatizer): void {
  lemmatizer = l;
}
export const lemmatizerReady: Promise<void> =
  typeof window !== "undefined"
    ? import("wink-lemmatizer").then((m) => setLemmatizer(m.default)).catch(() => undefined)
    : Promise.resolve();

/** Chuẩn hóa một token: chữ thường, bỏ dấu nháy sở hữu ('s, ’s) và nháy thừa ở hai đầu. */
export function normalizeWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/'s$/, "")
    .replace(/^'+|'+$/g, "");
}

/**
 * Các dạng gốc có thể của một từ, theo thứ tự ưu tiên: chính nó → động từ → danh từ → tính từ.
 * Dùng để tra từ điển ("hung" → "hang") và để khớp Memory Highlight ("grapes" ↔ thẻ "grape").
 */
export function lemmaCandidates(raw: string): string[] {
  const w = normalizeWord(raw);
  if (!w) return [];
  const out = new Set<string>([w]);
  if (!lemmatizer) return [...out]; // chưa nạp xong (hoặc đang render phía server): chỉ dạng nguyên văn
  for (const fn of [lemmatizer.verb, lemmatizer.noun, lemmatizer.adjective]) {
    const l = fn(w);
    if (l) out.add(l);
  }
  return [...out];
}
