export interface Token {
  text: string;
  /** offset ký tự bắt đầu trong đoạn */
  start: number;
  isWord: boolean;
}

// Từ tiếng Anh: chữ cái, cho phép nháy/gạch nối ở giữa (don't, well-known).
const WORD_RE = /[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’-][A-Za-zÀ-ÖØ-öø-ÿ]+)*/g;

/** Tách đoạn văn thành chuỗi token xen kẽ từ / không phải từ, ghép lại đúng bằng văn bản gốc. */
export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let last = 0;
  for (const m of text.matchAll(WORD_RE)) {
    const start = m.index!;
    if (start > last) tokens.push({ text: text.slice(last, start), start: last, isWord: false });
    tokens.push({ text: m[0], start, isWord: true });
    last = start + m[0].length;
  }
  if (last < text.length) tokens.push({ text: text.slice(last), start: last, isWord: false });
  return tokens;
}

/** Câu chứa vị trí `offset`; nếu đoạn không có offset câu thì trả cả đoạn. */
export function sentenceAt(text: string, spans: Array<[number, number]> | undefined, offset: number): string {
  const span = spans?.find(([s, e]) => offset >= s && offset < e);
  return (span ? text.slice(span[0], span[1]) : text).trim();
}
