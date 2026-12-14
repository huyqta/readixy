/**
 * Kiểm tra dữ liệu sách song ngữ (và từ điển) trước khi đẩy lên R2.
 *
 *   pnpm validate:content [dir] [--strict] [--quiet]
 *
 * <dir> có thể là:
 *   - thư mục có books/ và dictionary/ (như samples/)
 *   - thư mục chứa nhiều sách: <dir>/<book_id>/manifest.json   (vd. bản xuất bilingual/)
 *   - thư mục của MỘT sách:    <dir>/manifest.json
 * Lỗi schema → exit 1. Cảnh báo căn đoạn chỉ in ra; --strict thì coi là lỗi.
 */
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { checkAlignment, chapterSchema, dictBundleSchema, manifestSchema } from "../packages/content-schema/src/index.ts";

const args = process.argv.slice(2);
const strict = args.includes("--strict");
const quiet = args.includes("--quiet");
const root = args.find((a) => !a.startsWith("--")) ?? "samples";
/** chương có > 10% cặp bất thường hoặc ≥ 3 cặp bất thường liền nhau → nghi lệch cả chương */
const CHAPTER_SUSPECT_RATIO = 0.1;
const CHAPTER_SUSPECT_RUN = 3;

let errors = 0;
let warnings = 0;

function report(file: string, issues: { path: PropertyKey[]; message: string }[]) {
  errors += issues.length;
  for (const i of issues) console.error(`✗ ${file} → ${i.path.join(".")}: ${i.message}`);
}

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(path, "utf8"));
}

async function validateBook(dir: string) {
  const bookId = basename(dir);
  const parsed = manifestSchema.safeParse(await readJson(join(dir, "manifest.json")).catch(() => null));
  if (!parsed.success) return report(join(dir, "manifest.json"), parsed.error.issues);
  const m = parsed.data;
  if (m.book_id !== bookId) report(dir, [{ path: ["book_id"], message: `"${m.book_id}" khác tên thư mục "${bookId}"` }]);
  const bilingual = m.languages.includes("en") && m.languages.includes("vi");
  let suspectChapters = 0;
  for (const ref of m.chapters) {
    const file = join(dir, ref.path);
    const ch = chapterSchema.safeParse(await readJson(file).catch(() => null));
    if (!ch.success) {
      report(file, ch.error.issues);
      continue;
    }
    if (ch.data.index !== ref.index || ch.data.book_id !== m.book_id) {
      report(file, [{ path: ["index"], message: "index/book_id không khớp manifest" }]);
    }
    if (!bilingual) continue;
    const a = checkAlignment(ch.data);
    const suspect = a.suspectRatio > CHAPTER_SUSPECT_RATIO || a.longestRun >= CHAPTER_SUSPECT_RUN;
    if (suspect) suspectChapters++;
    warnings += a.warnings.length;
    if (suspect || (!quiet && a.warnings.length)) {
      console.warn(
        `${suspect ? "⚠ NGHI LỆCH" : "· cảnh báo"} ${bookId} chương ${ref.index}: ${a.warnings.length}/${a.pairs} cặp bất thường, chuỗi dài nhất ${a.longestRun}`,
      );
      if (!quiet) for (const w of a.warnings.slice(0, 5)) console.warn(`    ${w.paragraphId}: ${w.message}`);
    }
  }
  console.log(`✓ ${bookId}: ${m.chapters.length} chương${bilingual ? (suspectChapters ? `, ${suspectChapters} chương nghi lệch` : ", căn đoạn ổn") : " (đơn ngữ)"}`);
}

async function bookDirs(dir: string): Promise<string[]> {
  if (existsSync(join(dir, "manifest.json"))) return [dir];
  const base = existsSync(join(dir, "books")) ? join(dir, "books") : dir;
  const names = await readdir(base, { withFileTypes: true }).catch(() => []);
  return names.filter((d) => d.isDirectory() && existsSync(join(base, d.name, "manifest.json"))).map((d) => join(base, d.name));
}

for (const dir of await bookDirs(root)) await validateBook(dir);

const dictDir = join(root, "dictionary");
for (const f of await readdir(dictDir).catch(() => [] as string[])) {
  const r = dictBundleSchema.safeParse(await readJson(join(dictDir, f)));
  if (!r.success) report(join(dictDir, f), r.error.issues);
  else console.log(`✓ dictionary/${f}: ${r.data.entries.length} mục`);
}

console.log(`\n${errors} lỗi, ${warnings} cảnh báo căn đoạn`);
if (errors || (strict && warnings)) process.exit(1);
