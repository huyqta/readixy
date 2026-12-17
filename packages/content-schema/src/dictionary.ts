import { z } from "zod";
import { cefrLevelSchema } from "./book";

/**
 * Một mục từ điển Anh–Việt. Nguồn dự kiến: Oxford 5000 (có cấp độ CEFR) + Merriam-Webster.
 * `headword` luôn viết thường; `forms` liệt kê các biến thể (went, gone…) để tra trực tiếp.
 */
/** Một nghĩa: tiếng Việt và/hoặc định nghĩa tiếng Anh (Oxford / MW learner). */
export const senseSchema = z
  .object({
    pos: z.string().optional(),
    vi: z.string().min(1).optional(),
    en: z.string().min(1).optional(),
    example: z.string().optional(),
  })
  .refine((s) => s.vi || s.en, "Nghĩa cần vi hoặc en");

export const dictEntrySchema = z.object({
  headword: z.string().min(1).regex(/^[^A-Z]*$/, "headword phải viết thường"),
  cefr: cefrLevelSchema.optional(),
  pos: z.array(z.string()).default([]),
  ipa: z.object({ uk: z.string().optional(), us: z.string().optional() }).default({}),
  forms: z.array(z.string()).default([]),
  senses: z.array(senseSchema).min(1),
  source: z.string().optional(),
});
export type DictEntry = z.infer<typeof dictEntrySchema>;

export const dictBundleSchema = z.object({
  version: z.string().min(1),
  entries: z.array(dictEntrySchema),
});
export type DictBundle = z.infer<typeof dictBundleSchema>;
