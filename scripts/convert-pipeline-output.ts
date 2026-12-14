/**
 * Chuyển dữ liệu trung gian của pipeline dịch → định dạng song ngữ của Readixy (phương án A1).
 *
 *   pnpm convert:pipeline <thư mục translated_chapters_json> [--out out/bilingual] [--book-id 11]
 *                         [--title-vi "Alice ở Xứ sở Thần tiên"] [--dry-run]
 *
 * Đầu vào (đúng như pipeline đang sinh):
 *   pg<ID>_bundle.json   { "ch_002": { title, html, … }, … }        ← bản gốc Gutenberg
 *   batch_*.json         [ { id: "ch_002", title, body_html, footnotes[] }, … ]  ← bản dịch
 * Đầu ra:
 *   <out>/<book_id>/manifest.json + chapters/<index>.json   → upload lên R2 tại bilingual/<book_id>/
 *
 * Chương có số khối lệch → cả cuốn KHÔNG được ghi (tránh đẩy lên sách thiếu chương), exit 1.
 */
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { checkAlignment, chapterSchema, manifestSchema, type BookManifest, type Chapter } from "../packages/content-schema/src/index.ts";
import { pairChapter, type Footnote } from "../apps/web/lib/server/epub/pair.ts";

interface EnChapter {
  title?: string;
  html: string;
  word_count?: number;
}
interface ViChapter {
  id: string;
  title?: string;
  body_html: string;
  footnotes?: Footnote[];
}

const argv = process.argv.slice(2);
const flag = (name: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const inputDir = argv.find((a, i) => !a.startsWith("--") && !argv[i - 1]?.startsWith("--"));
if (!inputDir) {
  console.error("Thiếu thư mục đầu vào. Ví dụ: pnpm convert:pipeline ./pg11/translated_chapters_json --out out/bilingual");
  process.exit(2);
}
const outRoot = flag("out") ?? "out/bilingual";
const dryRun = argv.includes("--dry-run");

const files = await readdir(inputDir);
const bundleFile = files.find((f) => /_bundle\.json$/.test(f));
if (!bundleFile) throw new Error(`Không thấy *_bundle.json trong ${inputDir}`);
const bookId = flag("book-id") ?? bundleFile.match(/^pg(\d+)_bundle\.json$/)?.[1];
if (!bookId) throw new Error(`Không suy ra được book_id từ ${bundleFile}; dùng --book-id`);

const en: Record<string, EnChapter> = JSON.parse(await readFile(join(inputDir, bundleFile), "utf8"));
const vi = new Map<string, ViChapter>();
for (const f of files.filter((f) => /^batch_.*\.json$/.test(f)).sort()) {
  for (const c of JSON.parse(await readFile(join(inputDir, f), "utf8")) as ViChapter[]) vi.set(c.id, c);
}

// Thứ tự chương = thứ tự trong bundle (= thứ tự spine của sách gốc).
const order = Object.keys(en).sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]));
const skipped = order.filter((id) => !vi.has(id));
const orphans = [...vi.keys()].filter((id) => !en[id]);

let failed = 0;
const chapters: Chapter[] = [];
const refs: BookManifest["chapters"] = [];

for (const id of order.filter((id) => vi.has(id))) {
  const e = en[id];
  const v = vi.get(id)!;
  // ch_002 → s2: trùng id chương & đoạn khi đọc EPUB bản dịch (OEBPS/ch_002.xhtml ở vị trí spine 2)
  const prefix = `s${Number(id.match(/\d+/)?.[0])}`;
  const r = pairChapter({ enHtml: e.html, viHtml: v.body_html, footnotes: v.footnotes, idPrefix: prefix });
  if (!r.ok) {
    failed++;
    console.error(`✗ ${id}: ${r.error}`);
    continue;
  }
  for (const n of r.notes) console.warn(`  · ${id} ${n}`);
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
  console.log(
    `✓ ${id} → chương ${index}: ${chapter.paragraphs.length} đoạn` +
      (a.warnings.length ? `, ${a.warnings.length} cặp cần xem (${a.warnings.map((w) => w.paragraphId).slice(0, 4).join(", ")}${a.warnings.length > 4 ? "…" : ""})` : ""),
  );
}

if (skipped.length) console.log(`· Bỏ qua (không có bản dịch): ${skipped.join(", ")}`);
if (orphans.length) console.warn(`⚠ Có bản dịch nhưng không có bản gốc: ${orphans.join(", ")}`);
if (failed || !chapters.length) {
  console.error(`\n${failed} chương lỗi — KHÔNG ghi sách ${bookId}. Kiểm tra lại các chương trên ở pipeline.`);
  process.exit(1);
}

const firstEn = en[order[0]]?.title?.trim();
const manifest = manifestSchema.parse({
  schema_version: 1,
  book_id: bookId,
  gutenberg_id: Number(bookId) || undefined,
  title: { en: firstEn, vi: flag("title-vi") },
  languages: ["en", "vi"],
  word_count: refs.reduce((n, r) => n + (r.word_count ?? 0), 0) || undefined,
  translation: { lang: "vi" },
  chapters: refs,
} satisfies Omit<BookManifest, "categories"> & { categories?: string[] });

const outDir = join(outRoot, bookId);
if (dryRun) {
  console.log(`\n(dry-run) Sẽ ghi ${chapters.length} chương vào ${outDir}`);
} else {
  await rm(outDir, { recursive: true, force: true });
  await mkdir(join(outDir, "chapters"), { recursive: true });
  for (const c of chapters) await writeFile(join(outDir, "chapters", `${c.index}.json`), JSON.stringify(c) + "\n");
  await writeFile(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`\nĐã ghi ${chapters.length} chương vào ${outDir}`);
  console.log(`Upload: R2 bilingual/${bookId}/  →  D1: UPDATE books SET bilingual_key = 'bilingual/${bookId}' WHERE id = '${bookId}';`);
}
