import { z } from "zod";
import type { BookManifest } from "@readixy/content-schema";

/**
 * File index do pipeline sinh cho mỗi EPUB trên R2 (vd. sample_manifest_pg11.index.json):
 * metadata + toc + spine + vị trí từng entry trong zip.
 */
export const epubIndexSchema = z.object({
  bookId: z.string(),
  epubKey: z.string(),
  metadata: z.object({
    title: z.string(),
    author: z.string().optional(),
    language: z.string().optional(),
    identifier: z.string().optional(),
  }),
  toc: z.array(z.object({ label: z.string(), href: z.string() })),
  spine: z.array(z.string()),
  entries: z.record(
    z.string(),
    z.object({
      fileName: z.string(),
      compressionMethod: z.number(),
      compressedSize: z.number(),
      uncompressedSize: z.number(),
      localHeaderOffset: z.number(),
    }),
  ),
});
export type EpubIndex = z.infer<typeof epubIndexSchema>;

/** Trang bìa không phải chương để đọc. */
const isCover = (href: string) => /(^|\/)cover\.x?html?$/i.test(href);
const stripFragment = (href: string) => href.split("#")[0];

export interface SpineChapter {
  /** đường dẫn file trong zip, vd. OEBPS/ch_002.xhtml */
  href: string;
  /** vị trí trong spine gốc (dùng làm tiền tố id đoạn, ổn định) */
  spineIndex: number;
  title: string;
}

/** Mỗi file trong spine (trừ bìa) = 1 chương; tên lấy từ mục lục, thiếu thì "Phần N". */
export function spineChapters(index: EpubIndex): SpineChapter[] {
  const titles = new Map<string, string>();
  for (const t of index.toc) {
    const href = stripFragment(t.href);
    if (!titles.has(href)) titles.set(href, t.label.trim());
  }
  return index.spine
    .map((href, spineIndex) => ({ href, spineIndex }))
    .filter(({ href }) => !isCover(href) && index.entries[href])
    .map((c, i) => ({ ...c, title: titles.get(c.href) ?? `Phần ${i + 1}` }));
}

export interface CatalogInfo {
  titleVi?: string;
  titleEn?: string;
  author?: string;
  summary?: string;
  gutenbergId?: number;
  translator?: string;
}

export function indexToManifest(index: EpubIndex, info: CatalogInfo = {}): BookManifest {
  const lang = index.metadata.language?.toLowerCase().startsWith("en") ? "en" : "vi";
  const chapters = spineChapters(index).map((c, i) => ({
    index: i,
    id: `s${c.spineIndex}`,
    title: { [lang]: c.title } as BookManifest["chapters"][number]["title"],
    path: c.href,
  }));
  return {
    schema_version: 1,
    book_id: index.bookId,
    gutenberg_id: info.gutenbergId,
    title: {
      vi: lang === "vi" ? (info.titleVi ?? index.metadata.title) : info.titleVi,
      en: lang === "en" ? index.metadata.title : info.titleEn,
    },
    author: info.author || index.metadata.author,
    languages: [lang],
    summary: info.summary,
    categories: [],
    translation: lang === "vi" ? { lang: "vi", translator: info.translator } : undefined,
    chapters,
  };
}
