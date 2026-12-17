import type { Chapter } from "./book";
import { TRANSLATED_CAPS } from "./translated-caps";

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
/**
 * Kịch ghi "OEDIPUS." ở lời thoại nhưng "Oedipus" trong câu → tên VIẾT HOA TOÀN BỘ (≥ 4 chữ) so không
 * phân biệt hoa/thường. Tên viết hoa chữ đầu vẫn so chính xác: hạ thường "Then", "May", "Say" (đầu dòng thơ)
 * sẽ trùng từ tiếng Việt "then", "may", "say".
 */
const ALL_CAPS = /^\p{Lu}{4,}$/u;
interface ViWords { exact: Set<string>; lower: Set<string> }
const viWordsOf = (text: string): ViWords => {
  const exact = words(text);
  return { exact, lower: new Set([...exact].map((w) => w.toLocaleLowerCase())) };
};
const hasWord = (vi: ViWords, w: string) => (ALL_CAPS.test(w) ? vi.lower.has(w.toLocaleLowerCase()) : vi.exact.has(w));

/**
 * Từ viết hoa chỉ là tên riêng nếu bản gốc KHÔNG bao giờ viết nó ở dạng thường trong chương:
 * "The"/"It"/"Many" đầu câu có "the"/"it"/"many" ở chỗ khác → không phải neo. Nếu không, chỉ cần bản
 * Việt trích một tựa tiếng Anh ("The Jumping Frog") là mọi đoạn mở đầu bằng "The" bị báo lệch.
 */
function anchorsOf(en: string, chapterViWords: ViWords, enLower: Set<string>): string[] {
  return [...words(en)].filter(
    (w) =>
      ANCHOR_RE.test(w) &&
      (/^\d/.test(w) || (!enLower.has(w.toLocaleLowerCase()) && !TRANSLATED_CAPS.has(w))) &&
      hasWord(chapterViWords, w),
  );
}

export function checkAlignment(chapter: Chapter, opts = ALIGNMENT_DEFAULTS): AlignmentReport {
  const warnings: AlignmentWarning[] = [];
  let pairs = 0;
  let run = 0;
  let longestRun = 0;
  let suspect = 0;
  // Chỉ đoạn nội dung: chú thích hay trích nguyên văn tiếng Anh ("The Queen of Hearts"),
  // tính cả chúng thì mọi từ tiếng Anh viết hoa đều thành "mỏ neo" giả.
  const chapterViWords = viWordsOf(
    chapter.paragraphs.filter((p) => CONTENT_TYPES.has(p.type)).map((p) => p.vi ?? "").join("\n"),
  );

  const enLower = new Set(
    [...words(chapter.paragraphs.filter((p) => CONTENT_TYPES.has(p.type)).map((p) => p.en ?? "").join("\n"))].filter((w) => /^\p{Ll}/u.test(w)),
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
    const anchors = anchorsOf(en, chapterViWords, enLower);
    const viWords = viWordsOf(vi);
    const missing = anchors.filter((a) => !hasWord(viWords, a));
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
