import type { Paragraph } from "@readixy/content-schema";
import { xhtmlToParagraphs } from "./xhtml";

/**
 * Ghép cặp một chương từ dữ liệu trung gian của pipeline dịch:
 *   - bản gốc: HTML chương Gutenberg (pgXX_bundle.json → html)
 *   - bản dịch: body_html + footnotes (batch_*.json)
 * Pipeline dịch giữ nguyên cấu trúc khối (p, pre, h5, class asterism/poem…), nên ghép theo THỨ TỰ KHỐI.
 * Số khối lệch nhau → báo lỗi, KHÔNG đoán: chương đó cần xem lại ở pipeline.
 */
export interface Footnote {
  id?: string;
  label: string;
  text: string;
}

export interface PairInput {
  enHtml: string;
  viHtml: string;
  footnotes?: Footnote[];
  /** tiền tố id đoạn, vd. "s2" — trùng với id khi đọc EPUB bản dịch để giữ vị trí đọc/highlight */
  idPrefix: string;
}

export type PairResult =
  | { ok: true; paragraphs: Paragraph[]; notes: string[] }
  | { ok: false; error: string; enCount: number; viCount: number };

export function pairChapter({ enHtml, viHtml, footnotes = [], idPrefix }: PairInput): PairResult {
  let en = xhtmlToParagraphs(enHtml, { lang: "en", idPrefix: "x" });
  const vi = xhtmlToParagraphs(viHtml, { lang: "vi", idPrefix: "x" });
  const notes: string[] = [];

  // Bản gốc có tiêu đề chương trong HTML (h2 "CHAPTER I. …"), bản dịch thì không → bỏ.
  if (en[0]?.type === "heading" && vi[0]?.type !== "heading") {
    en = en.slice(1);
  }
  if (en.length !== vi.length) {
    return { ok: false, error: `Số khối lệch: EN ${en.length} ≠ VI ${vi.length}`, enCount: en.length, viCount: vi.length };
  }

  const paragraphs: Paragraph[] = en.map((e, i) => {
    const v = vi[i];
    const id = `${idPrefix}p${i + 1}`;
    if (v.type === "separator" || e.type === "separator") {
      if (v.type !== e.type) notes.push(`${id}: một phía là dấu ngắt, phía kia là "${e.type === "separator" ? v.type : e.type}"`);
      return { id, type: "separator" };
    }
    if (e.type !== v.type) notes.push(`${id}: loại khối khác nhau (EN ${e.type}, VI ${v.type}) — dùng loại của bản dịch`);
    return { id, type: v.type, en: e.en, vi: v.vi };
  });

  // Chú thích của người dịch: chỉ có tiếng Việt, đặt cuối chương (giống EPUB bản dịch).
  // Cả dòng tiêu đề cũng là "note": nó không có bản gốc nên không được tính vào kiểm tra căn đoạn.
  if (footnotes.length) {
    paragraphs.push({ id: `${idPrefix}p${paragraphs.length + 1}`, type: "note", vi: "Chú thích" });
    for (const fn of footnotes) {
      paragraphs.push({ id: `${idPrefix}p${paragraphs.length + 1}`, type: "note", vi: `[${fn.label}] ${fn.text.trim()}` });
    }
  }
  return { ok: true, paragraphs, notes };
}
