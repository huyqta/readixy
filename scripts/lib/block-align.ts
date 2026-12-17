/**
 * Căn chỉnh đoạn EN ↔ VI không dùng AI (thuật toán Gale–Church + "neo").
 *
 * Bối cảnh: bản dịch giữ thứ tự đoạn của bản gốc, nhưng người/AI dịch đôi khi tách 1 đoạn thành 2,
 * gộp 2 đoạn thành 1, thêm lời giới thiệu, hoặc gộp nhiều chương thành một file. Vì vậy không thể
 * ghép theo chỉ số; ta tìm cách ghép "rẻ nhất" bằng quy hoạch động trên toàn bộ cuốn sách.
 *
 * Mỗi bước ghép (bead) là một trong: 1-1, 1-2, 2-1, 1-0 (đoạn EN không có bản dịch), 0-1 (đoạn VI thừa).
 * Chi phí của bead = chi phí độ dài (độ dài VI có khớp tỉ lệ dự kiến với EN không)
 *                  + chi phí loại bead (1-1 rẻ nhất, bỏ sót đắt nhất)
 *                  − thưởng neo (số, tên riêng, số La Mã tiêu đề xuất hiện ở cả hai phía)
 *                  + phạt khác loại khối (tiêu đề ↔ đoạn thường).
 */
import { TRANSLATED_CAPS } from "../../packages/content-schema/src/translated-caps.ts";

export interface AlignBlock {
  /** heading | text | quote | poem | separator … — cùng giá trị với Paragraph["type"] */
  type: string;
  text: string;
}

/** "1-1", "1-0", "0-1", hoặc gộp "k-1" / "1-k" (k = 2…MAX_MERGE) */
export type BeadKind = `${number}-${number}`;
/** nhóm bead để thống kê */
export type BeadGroup = "1-1" | "1-n" | "n-1" | "1-0" | "0-1";
export const MAX_MERGE = 8;
export function beadGroup(kind: BeadKind): BeadGroup {
  const [a, b] = kind.split("-").map(Number);
  if (a === 1 && b === 1) return "1-1";
  if (b === 0) return "1-0";
  if (a === 0) return "0-1";
  return a === 1 ? "1-n" : "n-1";
}
export interface Bead {
  kind: BeadKind;
  /** chỉ số khối EN (0, 1 hoặc 2 phần tử) */
  en: number[];
  vi: number[];
  cost: number;
  /** số neo của phía EN tìm thấy ở phía VI / tổng số neo của phía EN (chỉ khi có EN và VI) */
  anchorsHit: number;
  anchorsTotal: number;
}

export interface AlignStats {
  enBlocks: number;
  viBlocks: number;
  /** tỉ lệ độ dài VI/EN ước lượng trên toàn cuốn */
  ratio: number;
  beads: Record<BeadGroup, number>;
  /** % ký tự EN nằm trong bead có cả hai phía */
  enCoverage: number;
  /** trong các bead có neo: % bead mà ít nhất một neo khớp */
  anchorAgreement: number;
  anchoredBeads: number;
  /** số bead có cả hai phía nhưng độ dài lệch mạnh so với tỉ lệ dự kiến */
  lengthOutliers: number;
  /** số bead nghi lệch vị trí: neo không khớp đoạn của mình nhưng khớp đoạn VI kề bên */
  shiftSuspects: number;
}

export interface AlignResult {
  beads: Bead[];
  stats: AlignStats;
}

// ---- neo ------------------------------------------------------------------------------------

const ROMAN = /^(?=[ivxlcdm]+$)m{0,4}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/i;
const STOP_CAPS = new Set(
  "I A An The And But Or If In On At Of To For With By From As It He She We They You His Her Its Our Their My Your This That These Those There Then When Where What Who Why How Not No Yes Mr Mrs Miss Dr Sir Lady Lord Chapter Book Part".split(" "),
);

/** Neo phía EN: số (Ả Rập / La Mã trong tiêu đề) và từ viết hoa không đứng đầu câu (thường là tên riêng). */
export function enAnchors(text: string, isHeading: boolean): Set<string> {
  const out = new Set<string>();
  for (const m of text.matchAll(/\d+/g)) out.add(String(Number(m[0])));
  const words = text.split(/\s+/);
  for (let i = 0; i < words.length; i++) {
    const w = words[i].replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, "").replace(/['’]s$/u, "");
    if (!w) continue;
    if (isHeading && ROMAN.test(w) && w.length <= 6) {
      out.add(String(romanToInt(w)));
      continue;
    }
    if (w.length < 3 || !/^\p{Lu}\p{Ll}+$/u.test(w) || STOP_CAPS.has(w) || TRANSLATED_CAPS.has(w)) continue;
    const prev = words[i - 1] ?? "";
    // đứng đầu câu → có thể chỉ là từ thường viết hoa
    if (i === 0 || /[.!?:"“‘—]$/.test(prev)) continue;
    out.add(w);
  }
  return out;
}

function romanToInt(s: string): number {
  const v: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 };
  const t = s.toLowerCase();
  let n = 0;
  for (let i = 0; i < t.length; i++) {
    const a = v[t[i]], b = v[t[i + 1]] ?? 0;
    n += a < b ? -a : a;
  }
  return n;
}

/** Phía VI: tập số (gồm cả số La Mã trong tiêu đề) + tập từ (giữ hoa/thường để so tên riêng). */
interface ViIndex {
  nums: Set<string>;
  words: Set<string>;
}
function viIndex(text: string, isHeading: boolean): ViIndex {
  const nums = new Set<string>();
  for (const m of text.matchAll(/\d+/g)) nums.add(String(Number(m[0])));
  const words = new Set<string>();
  for (const m of text.matchAll(/[\p{L}\d]+/gu)) {
    words.add(m[0]);
    if (isHeading && ROMAN.test(m[0]) && m[0].length <= 6 && m[0] === m[0].toUpperCase()) nums.add(String(romanToInt(m[0])));
  }
  return { nums, words };
}

function hits(anchors: Set<string>, vis: ViIndex[]): number {
  let n = 0;
  for (const a of anchors) if (vis.some((v) => (/^\d+$/.test(a) ? v.nums.has(a) : v.words.has(a)))) n++;
  return n;
}

// ---- mục lục --------------------------------------------------------------------------------

const TOC_LINE = /^(chapter|chương|phần|part|book|quyển|tập|hồi|letter|thư|act|hồi|màn|scene|cảnh|[ivxlcdm]+\b|\d+\b)/i;
const TOC_MAX_CHARS = 90;
const TOC_MIN_RUN = 5;

/**
 * Chỉ số các khối thuộc mục lục: chuỗi ≥ 5 dòng ngắn liên tiếp, mỗi dòng mở đầu bằng "Chương/Chapter/
 * Phần/số La Mã/số". Bản dịch hay chép mục lục thành đoạn văn còn bản gốc để dạng bảng/liên kết (hoặc
 * ngược lại) → nếu giữ, chúng bị ghép nhầm với đoạn trích dẫn đầu sách.
 * Tiêu đề chương thật không bị loại vì giữa hai tiêu đề luôn có đoạn văn dài.
 */
export function tocIndices(blocks: (AlignBlock & { doc?: number })[]): Set<number> {
  const out = new Set<number>();
  let run: number[] = [];
  const flush = () => {
    // Tiêu đề thật đứng ngay sau mục lục (vd. "Chương 1." mở đầu chương 1) nằm liền chuỗi →
    // giữ lại phần tử cuối nếu theo sau nó là đoạn văn dài.
    while (run.length) {
      const last = run[run.length - 1];
      const next = blocks.slice(last + 1).find((b) => b.type !== "separator" && b.text.trim());
      if (next && next.text.length > TOC_MAX_CHARS * 2) run.pop();
      else break;
    }
    if (run.length >= TOC_MIN_RUN) run.forEach((k) => out.add(k));
    run = [];
  };
  blocks.forEach((b, k) => {
    // mục lục không kéo sang file khác của EPUB
    if (run.length && b.doc !== undefined && blocks[run[run.length - 1]].doc !== b.doc) flush();
    const t = b.text.trim();
    if (b.type !== "separator" && t.length > 0 && t.length <= TOC_MAX_CHARS && TOC_LINE.test(t)) run.push(k);
    else if (b.type === "separator" || t.length === 0) {
      /* bỏ qua, không cắt chuỗi */
    } else flush();
  });
  flush();
  return out;
}

// ---- chi phí --------------------------------------------------------------------------------

/** Độ dài "nội dung" — bỏ khoảng trắng và dấu câu để tỉ lệ ổn định hơn giữa hai ngôn ngữ. */
const contentLength = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, "").length;

// -log(prior) theo Gale–Church (1993), làm tròn. Gộp k khối: đắt dần theo k (bản dịch gộp cả chuỗi
// câu thoại ngắn thành một đoạn là có thật, nhưng hiếm).
const PRIOR_11 = 0.12, PRIOR_SKIP = 4.6, PRIOR_MERGE2 = 2.4, PRIOR_MERGE_STEP = 1.0;
const prior = (di: number, dj: number) =>
  di === 1 && dj === 1 ? PRIOR_11 : di === 0 || dj === 0 ? PRIOR_SKIP : PRIOR_MERGE2 + PRIOR_MERGE_STEP * (Math.max(di, dj) - 2);
const ANCHOR_BONUS = 1.5; // mỗi neo khớp
// mỗi neo EN không thấy bên VI. Chỉ tính neo "giữ nguyên" (có xuất hiện đâu đó trong bản VI),
// nên thiếu neo ở cặp đang xét là tín hiệu lệch đáng tin → phạt đáng kể.
const ANCHOR_MISS = 1.5;
const MAX_ANCHOR_EFFECT = 6;
const TYPE_MISMATCH = 3; // tiêu đề ↔ đoạn thường
const TYPE_MATCH_HEADING = 2;

/** Gale–Church: chi phí ≈ −log P(|δ|) với δ chuẩn hóa theo độ dài. */
function lengthCost(lenEn: number, lenVi: number, ratio: number, variance: number): number {
  if (lenEn === 0 && lenVi === 0) return 0;
  const mean = (lenEn + lenVi / ratio) / 2;
  const delta = (lenVi - lenEn * ratio) / Math.sqrt(Math.max(mean, 1) * variance);
  const p = 2 * (1 - normCdf(Math.abs(delta)));
  return -Math.log(Math.max(p, 1e-12));
}
function prefix(xs: number[]): number[] {
  const out = [0];
  for (const x of xs) out.push(out[out.length - 1] + x);
  return out;
}
function normCdf(x: number): number {
  // Abramowitz–Stegun 26.2.17
  const t = 1 / (1 + 0.2316419 * x);
  const d = 0.3989423 * Math.exp((-x * x) / 2);
  return 1 - d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
}

export interface AlignOptions {
  /** phương sai độ dài (Gale–Church dùng 6.8 cho cặp Âu; EN→VI lệch hơn) */
  variance?: number;
  /** nửa độ rộng dải tìm kiếm quanh đường chéo (số khối) */
  band?: number;
}

export function alignBlocks(en: AlignBlock[], vi: AlignBlock[], opts: AlignOptions = {}): AlignResult {
  const n = en.length, m = vi.length;
  const variance = opts.variance ?? 12;
  const band = opts.band ?? Math.max(60, Math.ceil(Math.abs(n - m) * 1.5) + 40);

  const lenEn = en.map((b) => contentLength(b.text));
  const lenVi = vi.map((b) => contentLength(b.text));
  const totalEn = lenEn.reduce((a, b) => a + b, 0), totalVi = lenVi.reduce((a, b) => a + b, 0);
  const ratio = totalEn > 0 && totalVi > 0 ? totalVi / totalEn : 1;
  const idxVi = vi.map((b) => viIndex(b.text, b.type === "heading"));
  // Neo chỉ có giá trị nếu bản dịch giữ nguyên nó ở đâu đó (tên riêng không Việt hóa, con số).
  const keptNums = new Set<string>(), keptWords = new Set<string>();
  for (const v of idxVi) { v.nums.forEach((x) => keptNums.add(x)); v.words.forEach((x) => keptWords.add(x)); }
  // Từ mà bản gốc có lúc viết thường ("the fox" / nhân vật "the Fox") không phải tên riêng: người dịch Việt hoá nó.
  const enLower = new Set<string>();
  for (const b of en) for (const w of b.text.match(/(?<!\p{L})\p{Ll}\p{L}*/gu) ?? []) enLower.add(w);
  const anchorsEn = en.map((b) => {
    const all = enAnchors(b.text, b.type === "heading");
    return new Set(
      [...all].filter((a) => (/^\d+$/.test(a) ? keptNums.has(a) : keptWords.has(a) && !enLower.has(a.toLowerCase()))),
    );
  });

  // DP trên dải chéo: cell (i, j) = đã dùng i khối EN và j khối VI.
  const INF = Number.POSITIVE_INFINITY;
  const W = m + 1;
  const cost = new Float64Array((n + 1) * W).fill(INF);
  const back = new Uint8Array((n + 1) * W); // chỉ số trong KINDS
  const KINDS: [number, number][] = [[1, 1], [1, 0], [0, 1]];
  for (let k = 2; k <= MAX_MERGE; k++) KINDS.push([k, 1], [1, k]);
  const sumEn = prefix(lenEn), sumVi = prefix(lenVi);
  const center = (i: number) => (n === 0 ? 0 : Math.round((i * m) / n));
  cost[0] = 0;

  const anchorScore = (i: number, j: number, di: number, dj: number) => {
    const vis = idxVi.slice(j - dj, j);
    let total = 0, hit = 0;
    for (let k = i - di; k < i; k++) { total += anchorsEn[k].size; hit += hits(anchorsEn[k], vis); }
    return { total, hit };
  };

  const beadCost = (i: number, j: number, di: number, dj: number): number => {
    let c = prior(di, dj);
    const le = sumEn[i] - sumEn[i - di], lv = sumVi[j] - sumVi[j - dj];
    if (di > 0 && dj > 0) {
      c += lengthCost(le, lv, ratio, variance);
      let enHead = false, viHead = false, enSep = false, viSep = false;
      for (let k = i - di; k < i; k++) { enHead ||= en[k].type === "heading"; enSep ||= en[k].type === "separator"; }
      for (let k = j - dj; k < j; k++) { viHead ||= vi[k].type === "heading"; viSep ||= vi[k].type === "separator"; }
      if (enHead !== viHead) c += TYPE_MISMATCH;
      else if (enHead && di === 1 && dj === 1) c -= TYPE_MATCH_HEADING;
      if (enSep !== viSep) c += TYPE_MISMATCH;
      const { total, hit } = anchorScore(i, j, di, dj);
      c -= Math.min(MAX_ANCHOR_EFFECT, hit * ANCHOR_BONUS);
      c += Math.min(MAX_ANCHOR_EFFECT, (total - hit) * ANCHOR_MISS);
    } else {
      // bỏ sót: phạt theo độ dài khối bị bỏ (khối dài bị bỏ = đáng ngờ hơn)
      c += Math.log1p((di ? le : lv / ratio) / 40);
    }
    return c;
  };

  for (let i = 0; i <= n; i++) {
    const lo = Math.max(0, center(i) - band), hi = Math.min(m, center(i) + band);
    for (let j = lo; j <= hi; j++) {
      if (i === 0 && j === 0) continue;
      let best = INF, bestK = 0;
      for (let k = 0; k < KINDS.length; k++) {
        const [di, dj] = KINDS[k];
        if (i < di || j < dj) continue;
        const prev = cost[(i - di) * W + (j - dj)];
        if (prev === INF) continue;
        const c = prev + beadCost(i, j, di, dj);
        if (c < best) { best = c; bestK = k; }
      }
      cost[i * W + j] = best;
      back[i * W + j] = bestK;
    }
  }
  if (cost[n * W + m] === INF) throw new Error(`Không căn được (dải ${band} quá hẹp cho EN ${n} / VI ${m})`);

  // truy vết
  const beads: Bead[] = [];
  let i = n, j = m;
  while (i > 0 || j > 0) {
    const [di, dj] = KINDS[back[i * W + j]];
    const enIdx = Array.from({ length: di }, (_, k) => i - di + k);
    const viIdx = Array.from({ length: dj }, (_, k) => j - dj + k);
    const { total, hit } = di && dj ? anchorScore(i, j, di, dj) : { total: 0, hit: 0 };
    beads.push({ kind: `${di}-${dj}`, en: enIdx, vi: viIdx, cost: cost[i * W + j] - cost[(i - di) * W + (j - dj)], anchorsHit: hit, anchorsTotal: total });
    i -= di; j -= dj;
  }
  beads.reverse();

  // thống kê chất lượng
  const counts: Record<BeadGroup, number> = { "1-1": 0, "1-n": 0, "n-1": 0, "1-0": 0, "0-1": 0 };
  let covered = 0, anchored = 0, agreed = 0, outliers = 0, shifts = 0;
  beads.forEach((b, k) => {
    if (!b.en.length || !b.vi.length || b.anchorsTotal === 0 || b.anchorsHit > 0) return;
    // Neo của đoạn này nằm ở đoạn VI bên cạnh — nhưng chỉ là bằng chứng lệch nếu đoạn EN bên cạnh
    // KHÔNG tự có neo đó. "Perry" được dịch thành "thưa giáo sư" ở đây còn đoạn kề nhắc "Perry" là bình thường.
    const nb = [beads[k - 1], beads[k + 1]].filter((x): x is Bead => !!x);
    const near = nb.flatMap((x) => x.vi).map((v) => idxVi[v]);
    const nearEn = new Set(nb.flatMap((x) => x.en).flatMap((e) => [...anchorsEn[e]]));
    const own = b.en.map((e) => new Set([...anchorsEn[e]].filter((a) => !nearEn.has(a))));
    if (near.length && own.some((a) => hits(a, near) > 0)) shifts++;
  });
  for (const b of beads) {
    counts[beadGroup(b.kind)]++;
    if (b.en.length && b.vi.length) {
      const le = b.en.reduce((s, k) => s + lenEn[k], 0), lv = b.vi.reduce((s, k) => s + lenVi[k], 0);
      covered += le;
      if (b.anchorsTotal > 0) { anchored++; if (b.anchorsHit > 0) agreed++; }
      if (le >= 80 && (lv / le > ratio * 2.2 || lv / le < ratio / 2.2)) outliers++;
    }
  }
  return {
    beads,
    stats: {
      enBlocks: n,
      viBlocks: m,
      ratio,
      beads: counts,
      enCoverage: totalEn ? covered / totalEn : 1,
      anchorAgreement: anchored ? agreed / anchored : 1,
      anchoredBeads: anchored,
      lengthOutliers: outliers,
      shiftSuspects: shifts,
    },
  };
}
