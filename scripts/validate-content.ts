/**
 * Kiểm tra toàn bộ sách & từ điển trong một thư mục theo schema của Readixy.
 * Dùng: pnpm validate:content [dir]   (mặc định: samples)
 * Cấu trúc: <dir>/books/<book_id>/manifest.json, chapters/*.json ; <dir>/dictionary/*.json
 */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { chapterSchema, dictBundleSchema, manifestSchema } from "../packages/content-schema/src/index.ts";

const root = process.argv[2] ?? "samples";
let errors = 0;

function report(file: string, issues: { path: PropertyKey[]; message: string }[]) {
  errors += issues.length;
  for (const i of issues) console.error(`✗ ${file} → ${i.path.join(".")}: ${i.message}`);
}

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(path, "utf8"));
}

const booksDir = join(root, "books");
for (const bookId of await readdir(booksDir).catch(() => [] as string[])) {
  const dir = join(booksDir, bookId);
  const parsed = manifestSchema.safeParse(await readJson(join(dir, "manifest.json")));
  if (!parsed.success) {
    report(join(dir, "manifest.json"), parsed.error.issues);
    continue;
  }
  const m = parsed.data;
  if (m.book_id !== bookId) report(dir, [{ path: ["book_id"], message: `khác tên thư mục (${bookId})` }]);
  for (const ref of m.chapters) {
    const file = join(dir, ref.path);
    const ch = chapterSchema.safeParse(await readJson(file).catch(() => null));
    if (!ch.success) report(file, ch.error.issues);
    else if (ch.data.index !== ref.index || ch.data.book_id !== m.book_id)
      report(file, [{ path: ["index"], message: "không khớp manifest" }]);
  }
  console.log(`✓ ${bookId}: ${m.chapters.length} chương`);
}

const dictDir = join(root, "dictionary");
for (const f of await readdir(dictDir).catch(() => [] as string[])) {
  const r = dictBundleSchema.safeParse(await readJson(join(dictDir, f)));
  if (!r.success) report(join(dictDir, f), r.error.issues);
  else console.log(`✓ dictionary/${f}: ${r.data.entries.length} mục`);
}

if (errors) {
  console.error(`\n${errors} lỗi`);
  process.exit(1);
}
