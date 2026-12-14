/**
 * Ghép EPUB gốc (Gutenberg, tiếng Anh) + EPUB bản dịch (tiếng Việt) thành sách song ngữ — KHÔNG dùng AI.
 *
 *  1. Trải phẳng mọi đoạn của cả cuốn (bỏ boilerplate Gutenberg, mục lục, chú thích của người dịch).
 *  2. Căn chỉnh toàn cuốn bằng block-align (Gale–Church + neo) → chịu được chương bị gộp/tách,
 *     đoạn bị tách/gộp, lời giới thiệu thêm vào.
 *  3. Cắt lại theo chương của BẢN GỐC (spine EN), gắn chú thích VI vào chương chứa đoạn VI tương ứng.
 *  4. Chấm điểm cả cuốn: "ok" (tự động bật), "review" (cần xem), "fail" (không dùng được).
 */
import {
  checkAlignment,
  chapterSchema,
  manifestSchema,
  splitSentences,
  type BookManifest,
  type Chapter,
  type Paragraph,
} from "../../packages/content-schema/src/index.ts";
import { alignBlocks, tocIndices, type AlignBlock, type AlignStats } from "./block-align.ts";
import type { EpubContent } from "./epub-file.ts";

export type Verdict = "ok" | "review" | "fail";

export interface PairBookResult {
  verdict: Verdict;
  reasons: string[];
  stats: AlignStats & { tocDroppedEn: number; tocDroppedVi: number };
  manifest?: BookManifest;
  chapters?: Chapter[];
}

/** Ngưỡng chấm điểm — chỉnh ở đây sau khi xem thêm dữ liệu thật. */
export const THRESHOLDS = {
  /** % ký tự EN có bản dịch */
  okCoverage: 0.98,
  reviewCoverage: 0.9,
  /** % bead nghi lệch vị trí */
  okShift: 0.003,
  reviewShift: 0.02,
  /** % đoạn EN không có cặp hoặc đoạn VI thừa */
  okUnmatched: 0.05,
  reviewUnmatched: 0.15,
  /** trong các cặp có neo: % neo khớp */
  okAnchors: 0.85,
};

interface Flat extends AlignBlock {
  doc: number;
  para: Paragraph;
}

const textOf = (p: Paragraph) => p.en ?? p.vi ?? "";

function flatten(content: EpubContent): { blocks: Flat[]; notes: Map<number, Paragraph[]> } {
  const blocks: Flat[] = [];
  const notes = new Map<number, Paragraph[]>();
  content.docs.forEach((d, doc) => {
    for (const p of d.paras) {
      if (p.type === "note") {
        notes.set(doc, [...(notes.get(doc) ?? []), p]);
        continue;
      }
      blocks.push({ type: p.type, text: textOf(p), doc, para: p });
    }
  });
  return { blocks, notes };
}

export interface PairBookInput {
  bookId: string;
  gutenbergId?: number;
  en: EpubContent;
  vi: EpubContent;
}

export function pairBook({ bookId, gutenbergId, en, vi }: PairBookInput): PairBookResult {
  const E = flatten(en), V = flatten(vi);
  const tocEn = tocIndices(E.blocks), tocVi = tocIndices(V.blocks);
  const enBlocks = E.blocks.filter((_, k) => !tocEn.has(k));
  const viBlocks = V.blocks.filter((_, k) => !tocVi.has(k));

  if (!enBlocks.length || !viBlocks.length) {
    const empty = { enBlocks: enBlocks.length, viBlocks: viBlocks.length, ratio: 0, beads: { "1-1": 0, "1-n": 0, "n-1": 0, "1-0": 0, "0-1": 0 }, enCoverage: 0, anchorAgreement: 0, anchoredBeads: 0, lengthOutliers: 0, shiftSuspects: 0 };
    return { verdict: "fail", reasons: ["một trong hai EPUB không có nội dung"], stats: { ...empty, tocDroppedEn: tocEn.size, tocDroppedVi: tocVi.size } };
  }

  const { beads, stats } = alignBlocks(enBlocks, viBlocks);
  const fullStats = { ...stats, tocDroppedEn: tocEn.size, tocDroppedVi: tocVi.size };

  // ---- chấm điểm ----
  const reasons: string[] = [];
  const total = beads.length;
  const unmatched = (stats.beads["1-0"] + stats.beads["0-1"]) / total;
  const shift = stats.shiftSuspects / total;
  const T = THRESHOLDS;
  let verdict = "ok" as Verdict;
  const worse = (v: Verdict) => {
    if (v === "fail" || (v === "review" && verdict === "ok")) verdict = v;
  };
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  if (stats.enCoverage < T.reviewCoverage) { worse("fail"); reasons.push(`chỉ ${pct(stats.enCoverage)} nội dung gốc có bản dịch`); }
  else if (stats.enCoverage < T.okCoverage) { worse("review"); reasons.push(`${pct(stats.enCoverage)} nội dung gốc có bản dịch`); }
  if (shift > T.reviewShift) { worse("fail"); reasons.push(`${pct(shift)} cặp nghi lệch vị trí`); }
  else if (shift > T.okShift) { worse("review"); reasons.push(`${stats.shiftSuspects} cặp nghi lệch vị trí`); }
  if (unmatched > T.reviewUnmatched) { worse("fail"); reasons.push(`${pct(unmatched)} đoạn không ghép được`); }
  else if (unmatched > T.okUnmatched) { worse("review"); reasons.push(`${pct(unmatched)} đoạn không ghép được`); }
  if (stats.anchoredBeads >= 20 && stats.anchorAgreement < T.okAnchors) { worse("review"); reasons.push(`tên riêng/số chỉ khớp ${pct(stats.anchorAgreement)}`); }
  if (verdict === "fail") return { verdict, reasons, stats: fullStats };

  // ---- dựng chương theo spine bản gốc ----
  const join = (parts: Flat[]) => parts.map((b) => b.text).join(parts.some((b) => b.type === "poem") ? "\n\n" : " ");
  type Pending = {
    paragraphs: Omit<Paragraph, "id">[];
    viDocs: Set<number>;
    titleEn?: string;
    titleVi?: string;
    fallbackEn?: string;
    fallbackVi?: string;
  };
  const byDoc = new Map<number, Pending>();
  let lastDoc = enBlocks[0].doc;
  // Đoạn VI thừa thuộc chương EN đang đọc — trừ tiêu đề: tiêu đề mở đầu phần đi SAU nó,
  // nên tiêu đề VI thừa ở ranh giới chương thuộc chương EN kế tiếp.
  const nextEnDoc = (from: number) => {
    for (let k = from; k < beads.length; k++) if (beads[k].en.length) return enBlocks[beads[k].en[0]].doc;
    return undefined;
  };
  for (const [bi, b] of beads.entries()) {
    const es = b.en.map((k) => enBlocks[k]), vs = b.vi.map((k) => viBlocks[k]);
    const viHeadingOnly = !es.length && vs.every((v) => v.type === "heading");
    const doc = es.length ? es[0].doc : viHeadingOnly ? (nextEnDoc(bi + 1) ?? lastDoc) : lastDoc;
    lastDoc = doc;
    const ch = byDoc.get(doc) ?? { paragraphs: [], viDocs: new Set<number>() };
    byDoc.set(doc, ch);
    vs.forEach((v) => ch.viDocs.add(v.doc));

    const enText = es.length ? join(es) : undefined;
    const viText = vs.length ? join(vs) : undefined;
    const types = [...es, ...vs].map((x) => x.type);
    if (types.length && types.every((t) => t === "separator")) { ch.paragraphs.push({ type: "separator" }); continue; }
    // ưu tiên loại khối của bản gốc; tiêu đề chỉ khi cả hai phía (hoặc phía duy nhất) là tiêu đề
    const type = (es[0]?.type ?? vs[0]?.type ?? "text") as Paragraph["type"];
    const finalType = type === "separator" ? "text" : type === "heading" && vs.length && !vs.some((v) => v.type === "heading") ? "text" : type;
    // tên chương = tiêu đề ở ĐẦU chương; tiêu đề lạc ở cuối (thường là dòng thừa của bản dịch) không tính
    if (finalType === "heading" && ch.paragraphs.length < 3) {
      ch.titleEn ??= enText;
      ch.titleVi ??= viText;
    } else if (ch.paragraphs.length < 3) {
      // dự phòng: tiêu đề bị gộp vào đoạn văn → vẫn lấy làm tên chương
      ch.fallbackEn ??= es.find((e) => e.type === "heading")?.text;
      ch.fallbackVi ??= vs.find((v) => v.type === "heading")?.text;
    }
    ch.paragraphs.push({ type: finalType, ...(enText ? { en: enText } : {}), ...(viText ? { vi: viText } : {}) });
  }

  // chú thích VI: theo file VI chứa đoạn được dịch → gắn vào chương EN cuối cùng dùng file đó
  const noteHome = new Map<number, number>();
  for (const [doc, ch] of [...byDoc.entries()].sort((a, b) => a[0] - b[0])) for (const vd of ch.viDocs) noteHome.set(vd, doc);
  for (const [vd, ns] of V.notes) {
    const home = noteHome.get(vd);
    if (home === undefined) continue;
    const ch = byDoc.get(home)!;
    ch.paragraphs.push(...ns.map((n) => ({ type: "note" as const, vi: n.vi ?? "" })));
  }

  const chapters: Chapter[] = [];
  const refs: BookManifest["chapters"] = [];
  for (const [doc, ch] of [...byDoc.entries()].sort((a, b) => a[0] - b[0])) {
    // chương chỉ có tiêu đề/khối rỗng (trang bìa, trang tên sách) vẫn giữ: người đọc thấy đủ như bản gốc
    if (!ch.paragraphs.some((p) => p.en || p.vi)) continue;
    const index = chapters.length;
    const prefix = `e${doc}`; // ổn định theo vị trí spine của bản gốc
    const paragraphs = ch.paragraphs.map((p, i) => {
      const out: Paragraph = { id: `${prefix}p${i + 1}`, ...p } as Paragraph;
      const sentences: Paragraph["sentences"] = {};
      if (p.en) sentences.en = splitSentences(p.en);
      if (p.vi) sentences.vi = splitSentences(p.vi);
      if (p.en || p.vi) out.sentences = sentences;
      return out;
    });
    chapters.push(chapterSchema.parse({ schema_version: 1, book_id: bookId, index, paragraphs }));
    const short = (s?: string) => s?.replace(/\s+/g, " ").trim().slice(0, 160) || undefined;
    refs.push({
      index,
      id: prefix,
      title: { en: short(ch.titleEn ?? ch.fallbackEn) ?? `Part ${index + 1}`, vi: short(ch.titleVi ?? ch.fallbackVi) },
      word_count: paragraphs.reduce((n, p) => n + (p.en?.split(/\s+/).filter(Boolean).length ?? 0), 0),
      path: `chapters/${index}.json`,
    });
  }

  // kiểm tra căn đoạn có sẵn (tỉ lệ độ dài + neo theo chương) → chương đáng ngờ = lý do "review"
  const suspect = chapters.filter((c) => {
    const a = checkAlignment(c);
    return a.suspectRatio > 0.1 || a.longestRun >= 3;
  }).length;
  if (suspect > 0 && verdict === "ok") {
    verdict = "review";
    reasons.push(`${suspect}/${chapters.length} chương có dấu hiệu lệch (checkAlignment)`);
  }

  const manifest = manifestSchema.parse({
    schema_version: 1,
    book_id: bookId,
    gutenberg_id: gutenbergId,
    title: { en: en.title ?? bookId, vi: vi.title },
    author: en.author,
    languages: ["en", "vi"],
    word_count: refs.reduce((n, r) => n + (r.word_count ?? 0), 0),
    translation: { lang: "vi" },
    chapters: refs,
  });
  return { verdict, reasons, stats: fullStats, manifest, chapters };
}
