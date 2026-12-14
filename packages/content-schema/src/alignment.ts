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
const ANCHOR_RE = /\b(?:[A-Z][A-Za-z’'-]{2,}|\d{2,})\b/g;

function anchorsOf(en: string, chapterVi: string): string[] {
  return [...new Set(en.match(ANCHOR_RE) ?? [])].filter((a) => chapterVi.includes(a));
}

export function checkAlignment(chapter: Chapter, opts = ALIGNMENT_DEFAULTS): AlignmentReport {
  const warnings: AlignmentWarning[] = [];
  let pairs = 0;
  let run = 0;
  let longestRun = 0;
  let suspect = 0;
  const chapterVi = chapter.paragraphs.map((p) => p.vi ?? "").join("\n");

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
    const anchors = anchorsOf(en, chapterVi);
    const missing = anchors.filter((a) => !vi.includes(a));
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
