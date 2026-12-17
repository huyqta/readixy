/**
 * Chuyển output pipeline dịch của MỘT cuốn (thư mục trên máy) → định dạng song ngữ của Readixy (A1).
 * Chạy hàng loạt thẳng trên R2: xem scripts/convert-r2.ts.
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
import { BATCH_RE, BUNDLE_RE, bilingualKeySql, convertPipelineBook, type ViChapter } from "./lib/pipeline-convert.ts";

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
const bundleFile = files.find((f) => BUNDLE_RE.test(f));
if (!bundleFile) throw new Error(`Không thấy pg<ID>_bundle.json trong ${inputDir}`);
const bookId = flag("book-id") ?? bundleFile.match(BUNDLE_RE)?.[1];
if (!bookId) throw new Error(`Không suy ra được book_id từ ${bundleFile}; dùng --book-id`);

const read = async (f: string) => JSON.parse(await readFile(join(inputDir, f), "utf8"));
const batches: ViChapter[][] = [];
for (const f of files.filter((f) => BATCH_RE.test(f)).sort()) batches.push(await read(f));

const r = convertPipelineBook({ bookId, en: await read(bundleFile), batches, titleVi: flag("title-vi") });

for (const l of r.log) {
  if (l.error) {
    console.error(`✗ ${l.sourceId}: ${l.error}`);
    continue;
  }
  for (const n of l.notes) console.warn(`  · ${l.sourceId} ${n}`);
  const w = l.warnings.length ? `, ${l.warnings.length} cặp cần xem (${l.warnings.slice(0, 4).map((x) => x.split(":")[0]).join(", ")}${l.warnings.length > 4 ? "…" : ""})` : "";
  console.log(`✓ ${l.sourceId} → chương ${l.index}: ${l.paragraphs} đoạn${w}`);
}
if (r.skipped.length) console.log(`· Bỏ qua (không có bản dịch): ${r.skipped.join(", ")}`);
if (r.orphans.length) console.warn(`⚠ Có bản dịch nhưng không có bản gốc: ${r.orphans.join(", ")}`);
if (!r.ok) {
  console.error(`\n${r.error} — KHÔNG ghi sách ${bookId}. Kiểm tra lại các chương trên ở pipeline.`);
  process.exit(1);
}

const outDir = join(outRoot, bookId);
if (dryRun) {
  console.log(`\n(dry-run) Sẽ ghi ${r.chapters.length} chương vào ${outDir}`);
} else {
  await rm(outDir, { recursive: true, force: true });
  await mkdir(join(outDir, "chapters"), { recursive: true });
  for (const c of r.chapters) await writeFile(join(outDir, "chapters", `${c.index}.json`), JSON.stringify(c) + "\n");
  await writeFile(join(outDir, "manifest.json"), JSON.stringify(r.manifest, null, 2) + "\n");
  console.log(`\nĐã ghi ${r.chapters.length} chương vào ${outDir}`);
  console.log(`Upload: R2 bilingual/${bookId}/  →  D1: ${bilingualKeySql(bookId, `bilingual/${bookId}`)}`);
}
