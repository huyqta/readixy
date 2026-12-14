import type { Chapter } from "./book";

/**
 * Phát hiện cặp đoạn EN–VI có khả năng bị lệch — dùng trong pipeline trước khi đẩy lên R2.
 * Hai tín hiệu:
 *  1. Tỉ lệ độ dài ký tự VI/EN: bản dịch tiếng Việt thường dài ~1,0–1,5 lần bản gốc.
 *  2. "Mỏ neo": tên riêng / con số giữ nguyên khi dịch (Alice, Dinah, 1865). Một mỏ neo chỉ được
 *     tính nếu nó xuất hiện ở đâu đó trong bản Việt của chương (tức là tên không bị dịch);
 *     khi đó nó phải có mặt trong đúng đoạn Việt tương ứng.
 * Đây là lưới an toàn, không thay được việc pipeline ghép cặp ngay lúc dịch.
 */
export interface AlignmentWarning {
  paragraphId: string;
  kind: "ratio" | "anchor" | "missing-en" | "missing-vi";
  message: string;
}

export interface AlignmentReport {
  chapterIndex: number;
  pairs: number;
  warnings: AlignmentWarning[];
  /** tỉ lệ cặp bất thường; > ngưỡng → nhiều khả năng cả chương bị lệch */
  suspectRatio: number;
  /** số cặp bất thường liền nhau dài nhất */
  longestRun: number;
}

export const ALIGNMENT_DEFAULTS = {
  minRatio: 0.5,
  maxRatio: 2.5,
  /** đoạn ngắn hơn (ký tự EN) thì bỏ qua kiểm tra tỉ lệ — quá nhiễu */
  minLength: 40,
};

const CONTENT_TYPES = new Set(["text", "quote", "poem", "heading"]);
// So khớp theo TỪ nguyên vẹn (Unicode), không theo chuỗi con: "The" không được khớp với "Theo".
const WORD_RE = /[\p{L}\p{Nd}]+(?:['’][\p{L}]+)*/gu;
const ANCHOR_RE = /^(?:\p{Lu}[\p{L}]{2,}|\d{2,})$/u;

function words(text: string): Set<string> {
  // bỏ sở hữu cách tiếng Anh: "Alice’s" → "Alice"
  return new Set((text.match(WORD_RE) ?? []).map((w) => w.replace(/['’]s$/u, "")));
}

function anchorsOf(en: string, chapterViWords: Set<string>): string[] {
  return [...words(en)].filter((w) => ANCHOR_RE.test(w) && chapterViWords.has(w));
}

export function checkAlignment(chapter: Chapter, opts = ALIGNMENT_DEFAULTS): AlignmentReport {
  const warnings: AlignmentWarning[] = [];
  let pairs = 0;
  let run = 0;
  let longestRun = 0;
  let suspect = 0;
  // Chỉ đoạn nội dung: chú thích hay trích nguyên văn tiếng Anh ("The Queen of Hearts"),
  // tính cả chúng thì mọi từ tiếng Anh viết hoa đều thành "mỏ neo" giả.
  const chapterViWords = words(
    chapter.paragraphs.filter((p) => CONTENT_TYPES.has(p.type)).map((p) => p.vi ?? "").join("\n"),
  );

  for (const p of chapter.paragraphs) {
    if (!CONTENT_TYPES.has(p.type)) continue;
    const en = p.en?.trim() ?? "";
    const vi = p.vi?.trim() ?? "";
    if (!en && vi) warnings.push({ paragraphId: p.id, kind: "missing-en", message: "Có bản dịch nhưng thiếu tiếng Anh" });
    if (en && !vi) warnings.push({ paragraphId: p.id, kind: "missing-vi", message: "Có tiếng Anh nhưng thiếu bản dịch" });
    if (!en || !vi) continue;
    pairs++;
    const ratio = vi.length / en.length;
    const badRatio = en.length >= opts.minLength && (ratio < opts.minRatio || ratio > opts.maxRatio);
    const anchors = anchorsOf(en, chapterViWords);
    const viWords = words(vi);
    const missing = anchors.filter((a) => !viWords.has(a));
    const badAnchor = anchors.length > 0 && missing.length * 2 > anchors.length;
    const bad = badRatio || badAnchor;
    if (bad) suspect++;
    if (badRatio) {
      warnings.push({ paragraphId: p.id, kind: "ratio", message: `Tỉ lệ VI/EN = ${ratio.toFixed(2)} (${vi.length}/${en.length} ký tự)` });
    }
    if (badAnchor) {
      warnings.push({ paragraphId: p.id, kind: "anchor", message: `Bản dịch thiếu tên/số có trong bản gốc: ${missing.join(", ")}` });
    }
    run = bad ? run + 1 : 0;
    longestRun = Math.max(longestRun, run);
  }
  return { chapterIndex: chapter.index, pairs, warnings, suspectRatio: pairs ? suspect / pairs : 0, longestRun };
}
