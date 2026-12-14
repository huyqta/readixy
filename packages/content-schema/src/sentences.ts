/**
 * Tách câu và trả về offset [start, end) của từng câu trong đoạn.
 * Quy tắc: câu kết thúc ở . ! ? … (kèm dấu nháy đóng) theo sau là khoảng trắng,
 * trừ khi từ đứng trước là từ viết tắt (Mr., Mrs., Dr., St.…).
 */
const ABBREVIATIONS = new Set(["mr", "mrs", "ms", "dr", "st", "jr", "sr", "vs", "etc", "e.g", "i.e", "ông", "bà"]);

export function splitSentences(text: string): Array<[number, number]> {
  const spans: Array<[number, number]> = [];
  const re = /[.!?…]+["'”’)\]]*(?=\s+|$)/g;
  let start = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const end = m.index + m[0].length;
    const before = text.slice(start, m.index).split(/\s+/).pop()?.toLowerCase() ?? "";
    if (m[0] === "." && ABBREVIATIONS.has(before.replace(/^["'“‘(]+/, ""))) continue;
    pushTrimmed(text, start, end, spans);
    start = end;
  }
  pushTrimmed(text, start, text.length, spans);
  return spans;
}

function pushTrimmed(text: string, s: number, e: number, out: Array<[number, number]>) {
  while (s < e && /\s/.test(text[s])) s++;
  while (e > s && /\s/.test(text[e - 1])) e--;
  if (e > s) out.push([s, e]);
}

/** Điền offset câu cho các đoạn còn thiếu — pipeline không bắt buộc phải tự tính. */
export function fillSentenceSpans<P extends { en?: string; vi?: string; sentences?: { en?: Array<[number, number]>; vi?: Array<[number, number]> } }>(
  paragraphs: P[],
): P[] {
  return paragraphs.map((p) => {
    const sentences = { ...p.sentences };
    for (const lang of ["en", "vi"] as const) {
      const text = p[lang];
      if (text && !sentences[lang]) sentences[lang] = splitSentences(text);
    }
    return Object.keys(sentences).length ? { ...p, sentences } : p;
  });
}
