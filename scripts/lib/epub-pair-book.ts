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
import { isProductionCredit, isSourceFootnote } from "./gutenberg.ts";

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
  /** chế độ thơ: dòng này tách từ khối số `group`; `stanza` = mở đầu khổ mới (sau dòng trống) */
  group?: number;
  stanza?: boolean;
  footnote?: boolean;
}

/** Khối EN từ ngần này dòng trở lên = cả đoạn thơ/kịch dài dồn vào một khối (vd. pg58 cả quyển trong một <p>). */
export const VERSE_LINES = 30;
const lines = (t: string) => t.split("\n").filter((l) => l.trim()).length;

/**
 * Văn xuôi bị ngắt dòng cứng (<pre>, trích dẫn chép tay) không phải thơ: dòng của nó dài đều gần lề
 * (trung vị 57–64 ký tự), còn dòng thơ ngắn (trung vị 30–45, đo trên Milton, Baudelaire, kịch thơ).
 */
const PROSE_LINE = 52;
function isVerse(text: string): boolean {
  const ls = text.split("\n").map((l) => l.trim().length).filter(Boolean).sort((a, b) => a - b);
  return ls.length >= 2 && ls[Math.floor((ls.length - 1) / 2)] < PROSE_LINE;
}

/**
 * Chế độ thơ: tách mọi khối nhiều dòng thành từng dòng (cả hai phía) để căn theo dòng —
 * người dịch thơ thường giữ số dòng, còn cách chia khối của hai EPUB thì khác hẳn nhau.
 */
function explode(blocks: Flat[], source = false): Flat[] {
  const out: Flat[] = [];
  blocks.forEach((b, g) => {
    // dòng thơ tiếng Việt dài hơn bản gốc → chỉ đo độ dài dòng ở phía bản gốc
    if (b.type === "heading" || b.type === "separator" || lines(b.text) < 2 || (source && !isVerse(b.text))) return void out.push(b);
    let blank = false;
    for (const l of b.text.split("\n")) {
      if (!l.trim()) { blank = true; continue; }
      // số dòng in lề phải của bản gốc ("… ancient bounds, 270") — chỉ bội số của 5
      const text = source ? l.trim().replace(/\s+(\d{1,4})$/, (m, n) => (Number(n) % 5 === 0 ? "" : m)) : l.trim();
      out.push({ ...b, type: "poem", text, group: g, stanza: blank });
      blank = false;
    }
  });
  return out;
}

/**
 * Gom các cặp dòng lại theo khối của bản dịch (khổ/lượt thoại người dịch chia),
 * dòng lẻ không cặp nhập vào cặp kề nếu cùng khối gốc.
 */
function regroup<B extends { en: number[]; vi: number[] }>(beads: B[], en: Flat[], vi: Flat[]): { en: number[]; vi: number[] }[] {
  const out: { en: number[]; vi: number[] }[] = [];
  const groups = (idx: number[], side: Flat[]) => new Set(idx.map((k) => side[k].group).filter((g) => g !== undefined));
  for (const b of beads) {
    const cur = out[out.length - 1];
    if (cur) {
      const gv = groups(b.vi, vi), cv = groups(cur.vi, vi);
      const ge = groups(b.en, en), ce = groups(cur.en, en);
      const sameVi = [...gv].some((g) => cv.has(g));
      const strayEn = !b.vi.length && [...ge].some((g) => ce.has(g));
      if (sameVi || strayEn) { cur.en.push(...b.en); cur.vi.push(...b.vi); continue; }
    }
    out.push({ en: [...b.en], vi: [...b.vi] });
  }
  return out;
}

const textOf = (p: Paragraph) => p.en ?? p.vi ?? "";

function flatten(content: EpubContent, source = false): { blocks: Flat[]; notes: Map<number, Paragraph[]> } {
  const blocks: Flat[] = [];
  const notes = new Map<number, Paragraph[]>();
  content.docs.forEach((d, doc) => {
    for (const p of d.paras) {
      if (p.type === "note") {
        notes.set(doc, [...(notes.get(doc) ?? []), p]);
        continue;
      }
      const text = textOf(p);
      if (source && isProductionCredit(text)) continue;
      // khối không có chữ/số (ảnh, "❦", "* * *") = dấu ngắt cảnh, không phải đoạn cần dịch
      const type = p.type !== "separator" && !/[\p{L}\p{Nd}]/u.test(text) ? "separator" : p.type;
      // chú thích bản gốc chèn trong thân sách: vẫn căn (có người dịch giữ nguyên chỗ), nhưng nếu không
      // có cặp thì không tính là thiếu bản dịch — bản dịch thường đưa chú thích xuống cuối chương
      blocks.push({ type, text, doc, para: p, ...(source && isSourceFootnote(text) ? { footnote: true } : {}) });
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
  // Sách dịch từ tiếng Pháp/Đức…: ghép vẫn "khớp" (độ dài tương quan) nhưng không phải song ngữ Anh–Việt.
  const srcLang = en.language?.toLowerCase().split(/[-_]/)[0];
  if (srcLang && srcLang !== "en") {
    const empty = { enBlocks: 0, viBlocks: 0, ratio: 0, beads: { "1-1": 0, "1-n": 0, "n-1": 0, "1-0": 0, "0-1": 0 }, enCoverage: 0, anchorAgreement: 0, anchoredBeads: 0, lengthOutliers: 0, shiftSuspects: 0 };
    return { verdict: "fail", reasons: [`bản gốc là tiếng "${srcLang}", không phải tiếng Anh — cần EPUB bản tiếng Anh`], stats: { ...empty, tocDroppedEn: 0, tocDroppedVi: 0 } };
  }
  const E = flatten(en, true), V = flatten(vi);
  const tocEn = tocIndices(E.blocks), tocVi = tocIndices(V.blocks);
  let enBlocks = E.blocks.filter((_, k) => !tocEn.has(k));
  let viBlocks = V.blocks.filter((_, k) => !tocVi.has(k));
  // Một khối ≥ 30 dòng (cả quyển/cả tập thơ trong một <p>) không thể ghép đúng bằng gộp ≤ 8 khối →
  // căn theo dòng. Thử trên Paradise Lost/Regained, kịch thơ, Baudelaire: không cuốn nào kém đi.
  // Khối văn xuôi ngắt dòng cứng thì không (khối nguyên vẹn vẫn ghép tốt theo cách thường).
  // …và chỉ khi hai bên chia khổ vênh hẳn: khối thơ EN trung bình dài gấp ≥ 2 lần khối thơ VI
  // (pg58: ~500 dòng/khối so với ~12). Bhagavad Gita pg2388 hai bên đều ~8–9 dòng/khổ → căn theo khối tốt hơn.
  const verseStats = (bs: Flat[], src: boolean) => {
    const vb = bs.filter((b) => b.type !== "heading" && lines(b.text) >= 2 && (!src || isVerse(b.text)));
    const total = vb.reduce((n, b) => n + lines(b.text), 0);
    return { total, avg: vb.length ? total / vb.length : 0 };
  };
  const vEn = verseStats(enBlocks, true), vVi = verseStats(viBlocks, false);
  const verse =
    enBlocks.some((b) => b.type !== "heading" && lines(b.text) >= VERSE_LINES && isVerse(b.text)) &&
    vVi.total >= 0.5 * vEn.total &&
    vEn.avg >= 2 * Math.max(1, vVi.avg);
  if (verse) { enBlocks = explode(enBlocks, true); viBlocks = explode(viBlocks); }

  if (!enBlocks.length || !viBlocks.length) {
    const empty = { enBlocks: enBlocks.length, viBlocks: viBlocks.length, ratio: 0, beads: { "1-1": 0, "1-n": 0, "n-1": 0, "1-0": 0, "0-1": 0 }, enCoverage: 0, anchorAgreement: 0, anchoredBeads: 0, lengthOutliers: 0, shiftSuspects: 0 };
    return { verdict: "fail", reasons: ["một trong hai EPUB không có nội dung"], stats: { ...empty, tocDroppedEn: tocEn.size, tocDroppedVi: tocVi.size } };
  }

  const aligned = alignBlocks(enBlocks, viBlocks);
  const stats = aligned.stats;
  const beads = verse ? regroup(aligned.beads, enBlocks, viBlocks) : aligned.beads;
  const fullStats = { ...stats, tocDroppedEn: tocEn.size, tocDroppedVi: tocVi.size };

  // ---- chấm điểm ----
  const reasons: string[] = [];
  const total = aligned.beads.length;
  // tiêu đề người dịch thêm/bỏ ("Phần II — Phương Pháp Luận") hay dấu ngắt cảnh: vô hại khi đọc → không tính
  const isContent = (b: Flat) => b.type !== "heading" && b.type !== "separator" && !b.footnote;
  const unmatchedBeads = aligned.beads.filter((b) => (!b.en.length || !b.vi.length) && [...b.en.map((k) => enBlocks[k]), ...b.vi.map((k) => viBlocks[k])].some(isContent)).length;
  const unmatched = unmatchedBeads / total;
  const shift = stats.shiftSuspects / total;
  const T = THRESHOLDS;
  let verdict = "ok" as Verdict;
  const worse = (v: Verdict) => {
    if (v === "fail" || (v === "review" && verdict === "ok")) verdict = v;
  };
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  // độ phủ không tính chú thích của bản gốc (người dịch hay bỏ/dời xuống cuối chương)
  const len = (b: Flat) => (b.text.match(/[\p{L}\p{Nd}]/gu) ?? []).length;
  let all = 0, covered = 0;
  for (const b of aligned.beads)
    for (const k of b.en) {
      if (enBlocks[k].footnote) continue;
      all += len(enBlocks[k]);
      if (b.vi.length) covered += len(enBlocks[k]);
    }
  const coverage = all ? covered / all : 1;
  fullStats.enCoverage = coverage; // báo cáo hiển thị đúng con số dùng để chấm
  if (coverage < T.reviewCoverage) { worse("fail"); reasons.push(`chỉ ${pct(coverage)} nội dung gốc có bản dịch`); }
  else if (coverage < T.okCoverage) { worse("review"); reasons.push(`${pct(coverage)} nội dung gốc có bản dịch`); }
  if (shift > T.reviewShift) { worse("fail"); reasons.push(`${pct(shift)} cặp nghi lệch vị trí`); }
  else if (shift > T.okShift) { worse("review"); reasons.push(`${stats.shiftSuspects} cặp nghi lệch vị trí`); }
  if (unmatched > T.reviewUnmatched) { worse("fail"); reasons.push(`${pct(unmatched)} đoạn không ghép được`); }
  else if (unmatched > T.okUnmatched) { worse("review"); reasons.push(`${pct(unmatched)} đoạn không ghép được`); }
  if (stats.anchoredBeads >= 20 && stats.anchorAgreement < T.okAnchors) { worse("review"); reasons.push(`tên riêng/số chỉ khớp ${pct(stats.anchorAgreement)}`); }
  if (verdict === "fail") return { verdict, reasons, stats: fullStats };

  // ---- dựng chương theo spine bản gốc ----
  const join = (parts: Flat[]) =>
    parts.every((b) => b.group !== undefined)
      ? parts.map((b, i) => (i && (b.stanza || b.group !== parts[i - 1].group) ? "\n" : "") + b.text).join("\n") // dòng thơ
      : parts.map((b) => b.text).join(parts.some((b) => b.type === "poem") ? "\n\n" : " ");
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
  // chú thích của bản gốc (khối note trong EPUB EN): đã biết chương EN → gắn thẳng (chỉ có tiếng Anh)
  for (const [doc, ns] of E.notes) byDoc.get(doc)?.paragraphs.push(...ns.map((n) => ({ type: "note" as const, en: n.en ?? "" })));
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
  // Chương ngắn (trang tên sách, lời đề tặng 4–7 đoạn): 1–2 cặp lệch đã vượt 10% nhưng vô hại → cần ≥ 3 cặp.
  const suspect = chapters.filter((c) => {
    const a = checkAlignment(c);
    return a.longestRun >= 3 || (a.suspectRatio > 0.1 && a.suspectRatio * a.pairs >= 3);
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
