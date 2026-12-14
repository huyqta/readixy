import lemmatizer from "wink-lemmatizer";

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
  for (const fn of [lemmatizer.verb, lemmatizer.noun, lemmatizer.adjective]) {
    const l = fn(w);
    if (l) out.add(l);
  }
  return [...out];
}
