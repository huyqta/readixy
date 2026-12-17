/**
 * Lõi chuyển đổi output pipeline dịch → sách song ngữ (A1). Thuần hàm, không đọc/ghi file:
 * dùng chung cho CLI một cuốn (convert-pipeline-output.ts) và chạy hàng loạt trên R2 (convert-r2.ts).
 */
import { checkAlignment, chapterSchema, manifestSchema, type BookManifest, type Chapter } from "../../packages/content-schema/src/index.ts";
import { pairChapter, type Footnote } from "../../apps/web/lib/server/epub/pair.ts";

export interface EnChapter {
  title?: string;
  html: string;
  word_count?: number;
}
export interface ViChapter {
  id: string;
  title?: string;
  body_html: string;
  footnotes?: Footnote[];
}

export interface ConvertInput {
  bookId: string;
  /** nội dung pg<ID>_bundle.json */
  en: Record<string, EnChapter>;
  /** nội dung các batch_*.json, theo thứ tự tên file */
  batches: ViChapter[][];
  titleVi?: string;
}

export interface ChapterLog {
  sourceId: string;
  index?: number;
  paragraphs?: number;
  error?: string;
  notes: string[];
  warnings: string[];
}

export type ConvertResult =
  | {
      ok: true;
      manifest: BookManifest;
      chapters: Chapter[];
      log: ChapterLog[];
      skipped: string[];
      orphans: string[];
      /** chương có dấu hiệu lệch hàng loạt (nên xem tay trước khi bật cho người đọc) */
      suspectChapters: number[];
    }
  | { ok: false; error: string; log: ChapterLog[]; skipped: string[]; orphans: string[] };

export const BUNDLE_RE = /(?:^|\/)pg(\d+)_bundle\.json$/;
export const BATCH_RE = /(?:^|\/)batch_[^/]*\.json$/;

const chapterNumber = (id: string) => Number(id.match(/\d+/)?.[0]);

export function convertPipelineBook({ bookId, en, batches, titleVi }: ConvertInput): ConvertResult {
  const vi = new Map<string, ViChapter>();
  for (const batch of batches) for (const c of batch) vi.set(c.id, c);

  // Thứ tự chương = số trong id (ch_002 < ch_010) = thứ tự spine của sách gốc.
  const order = Object.keys(en).sort((a, b) => chapterNumber(a) - chapterNumber(b));
  const skipped = order.filter((id) => !vi.has(id));
  const orphans = [...vi.keys()].filter((id) => !en[id]);

  const log: ChapterLog[] = [];
  const chapters: Chapter[] = [];
  const refs: BookManifest["chapters"] = [];
  const suspectChapters: number[] = [];

  for (const id of order.filter((id) => vi.has(id))) {
    const e = en[id];
    const v = vi.get(id)!;
    // ch_002 → s2: trùng id chương & đoạn khi đọc EPUB bản dịch (OEBPS/ch_002.xhtml ở vị trí spine 2)
    const prefix = `s${chapterNumber(id)}`;
    const r = pairChapter({ enHtml: e.html, viHtml: v.body_html, footnotes: v.footnotes, idPrefix: prefix });
    if (!r.ok) {
      log.push({ sourceId: id, error: r.error, notes: [], warnings: [] });
      continue;
    }
    const index = chapters.length;
    const chapter = chapterSchema.parse({ schema_version: 1, book_id: bookId, index, paragraphs: r.paragraphs });
    chapters.push(chapter);
    refs.push({
      index,
      id: prefix,
      title: { en: e.title?.replace(/\s+/g, " ").trim() || undefined, vi: v.title?.trim() || undefined },
      word_count: e.word_count,
      path: `chapters/${index}.json`,
    });
    const a = checkAlignment(chapter);
    if (a.suspectRatio > 0.1 || a.longestRun >= 3) suspectChapters.push(index);
    log.push({
      sourceId: id,
      index,
      paragraphs: chapter.paragraphs.length,
      notes: r.notes,
      warnings: a.warnings.map((w) => `${w.paragraphId}: ${w.message}`),
    });
  }

  const failed = log.filter((l) => l.error);
  // Một chương lệch → không xuất cả cuốn: sách thiếu chương giữa chừng còn tệ hơn đọc EPUB tiếng Việt.
  if (failed.length) return { ok: false, error: `${failed.length} chương lệch số khối`, log, skipped, orphans };
  if (!chapters.length) return { ok: false, error: "không có chương nào có bản dịch", log, skipped, orphans };

  const manifest = manifestSchema.parse({
    schema_version: 1,
    book_id: bookId,
    gutenberg_id: Number(bookId) || undefined,
    title: { en: en[order[0]]?.title?.replace(/\s+/g, " ").trim(), vi: titleVi },
    languages: ["en", "vi"],
    word_count: refs.reduce((n, r) => n + (r.word_count ?? 0), 0) || undefined,
    translation: { lang: "vi" },
    chapters: refs,
  } satisfies Omit<BookManifest, "categories"> & { categories?: string[] });

  return { ok: true, manifest, chapters, log, skipped, orphans, suspectChapters };
}

/** Câu lệnh D1 đánh dấu sách đã có bản song ngữ — theo gutenberg_en_id nên không cần biết books.id. */
export function bilingualKeySql(gutenbergId: string, prefix: string): string {
  if (!/^\d+$/.test(gutenbergId)) throw new Error(`gutenberg id không hợp lệ: ${gutenbergId}`);
  return `UPDATE books SET bilingual_key = '${prefix.replace(/'/g, "''")}' WHERE gutenberg_en_id = ${gutenbergId};`;
}
