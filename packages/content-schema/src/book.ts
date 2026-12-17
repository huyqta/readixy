import { z } from "zod";

/**
 * Hợp đồng dữ liệu giữa pipeline dịch sách và app Readixy.
 * Một cuốn sách = manifest.json + chapters/<index>.json trên R2.
 * Nếu pipeline hiện tại xuất định dạng khác, viết adapter chuyển về đúng schema này
 * (xem apps/web/lib/server/content-source.ts) thay vì sửa UI.
 */

export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export const cefrLevelSchema = z.enum(CEFR_LEVELS);
export type CefrLevel = z.infer<typeof cefrLevelSchema>;

/** Văn bản 2 ngôn ngữ; sách chỉ có bản dịch thì chỉ có `vi` (ít nhất phải có một). */
const bilingualText = z
  .object({ en: z.string().min(1).optional(), vi: z.string().min(1).optional() })
  .refine((t) => t.en || t.vi, "Cần ít nhất en hoặc vi");
export type BilingualText = z.infer<typeof bilingualText>;

/** [start, end) offset ký tự của từng câu trong đoạn — dùng cho TTS, A-B repeat, câu ngữ cảnh. */
const sentenceSpans = z.array(z.tuple([z.number().int().min(0), z.number().int().min(0)]));

export const paragraphSchema = z.object({
  /** ID ổn định qua các lần xuất bản lại; highlight & tiến độ đọc neo vào đây. */
  id: z.string().min(1),
  /** note = chú thích cuối chương; separator = dấu ngắt cảnh (* * *) */
  type: z.enum(["text", "heading", "quote", "poem", "image", "note", "separator"]).default("text"),
  en: z.string().optional(),
  vi: z.string().optional(),
  sentences: z.object({ en: sentenceSpans.optional(), vi: sentenceSpans.optional() }).optional(),
});
export type Paragraph = z.infer<typeof paragraphSchema>;

export const chapterSchema = z
  .object({
    schema_version: z.literal(1),
    book_id: z.string().min(1),
    index: z.number().int().min(0),
    paragraphs: z.array(paragraphSchema).min(1),
  })
  .superRefine((ch, ctx) => {
    const seen = new Set<string>();
    ch.paragraphs.forEach((p, i) => {
      if (p.en === undefined && p.vi === undefined && p.type !== "separator") {
        ctx.addIssue({ code: "custom", path: ["paragraphs", i], message: "Đoạn không có en lẫn vi" });
      }
      if (seen.has(p.id)) {
        ctx.addIssue({ code: "custom", path: ["paragraphs", i, "id"], message: `Trùng paragraph id "${p.id}"` });
      }
      seen.add(p.id);
      for (const lang of ["en", "vi"] as const) {
        const text = p[lang] ?? "";
        p.sentences?.[lang]?.forEach(([s, e], j) => {
          if (s >= e || e > text.length) {
            ctx.addIssue({
              code: "custom",
              path: ["paragraphs", i, "sentences", lang, j],
              message: `Offset câu [${s}, ${e}) không hợp lệ với độ dài ${text.length}`,
            });
          }
        });
      }
    });
  });
export type Chapter = z.infer<typeof chapterSchema>;

export const chapterRefSchema = z.object({
  index: z.number().int().min(0),
  id: z.string().min(1),
  title: bilingualText,
  word_count: z.number().int().min(0).optional(),
  path: z.string().min(1),
});
export type ChapterRef = z.infer<typeof chapterRefSchema>;

export const manifestSchema = z
  .object({
    schema_version: z.literal(1),
    book_id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "book_id chỉ gồm a-z, 0-9, '-'"),
    gutenberg_id: z.number().int().positive().optional(),
    title: bilingualText,
    author: z.string().optional(),
    /** Ngôn ngữ có trong nội dung chương. ["vi"] = chỉ bản dịch, chưa đọc song ngữ được. */
    languages: z.array(z.enum(["en", "vi"])).min(1).default(["en", "vi"]),
    summary: z.string().optional(),
    cefr_level: cefrLevelSchema.optional(),
    categories: z.array(z.string()).default([]),
    word_count: z.number().int().min(0).optional(),
    translation: z
      .object({ lang: z.literal("vi"), translator: z.string().optional(), license: z.string().optional() })
      .optional(),
    cover: z.object({ en: z.string().optional(), vi: z.string().optional() }).optional(),
    chapters: z.array(chapterRefSchema).min(1),
  })
  .superRefine((m, ctx) => {
    m.chapters.forEach((c, i) => {
      if (c.index !== i) {
        ctx.addIssue({ code: "custom", path: ["chapters", i, "index"], message: `Chương thứ ${i} có index ${c.index}` });
      }
    });
  });
export type BookManifest = z.infer<typeof manifestSchema>;

/** Bản tóm tắt dùng cho trang thư viện / catalog (không chứa danh sách chương). */
export interface BookSummary {
  bookId: string;
  title: BilingualText;
  author?: string;
  cefrLevel?: CefrLevel;
  categories: string[];
  chapterCount: number;
  wordCount?: number;
  coverUrl?: string;
  hasTranslation: boolean;
  /** có văn bản tiếng Anh song song để đọc song ngữ / tra từ */
  hasEnglish: boolean;
}

export function toBookSummary(m: BookManifest, coverUrl?: string): BookSummary {
  return {
    bookId: m.book_id,
    title: m.title,
    author: m.author,
    cefrLevel: m.cefr_level,
    categories: m.categories,
    chapterCount: m.chapters.length,
    wordCount: m.word_count,
    coverUrl,
    hasTranslation: m.languages.includes("vi"),
    hasEnglish: m.languages.includes("en"),
  };
}
