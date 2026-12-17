/**
 * Quét các file .epub đã upload lên R2 (dạng `<book_id>/<ten_file>.epub`) và sinh file SQL
 * để cập nhật `epub_key`, `language`, `has_vi` trong D1 (`learnixy-reader`).
 *
 *   R2_ACCOUNT_ID=… R2_ACCESS_KEY_ID=… R2_SECRET_ACCESS_KEY=… R2_BUCKET=gutenberg \
 *   pnpm sync:epubs [--prefix ""] [--only 21,84] [--out out/sync-epubs.sql] [--local <thư mục>]
 *
 * Sau đó chạy:
 *   cd apps/web && npx wrangler d1 execute learnixy-reader --remote --file ../../out/sync-epubs.sql
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { DirStore, S3Store, type BlobStore } from "./lib/blob-store.ts";

const argv = process.argv.slice(2);
const flag = (name: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};

const prefix = flag("prefix") ?? "";
const only = flag("only") ? new Set(flag("only")!.split(",").map((s) => s.trim())) : undefined;
const outFile = flag("out") ?? "out/sync-epubs.sql";
const store: BlobStore = flag("local") ? new DirStore(flag("local")!) : S3Store.fromEnv();

const esc = (s: string) => s.replace(/'/g, "''");

/** Trích book_id từ key `<id>/file.epub` hoặc `.../pg<id>_...epub`. */
function extractBookId(key: string): string | undefined {
  const dirMatch = /^(\d+)\/[^/]+\.epub$/i.exec(key);
  if (dirMatch) return dirMatch[1];
  const pgMatch = /(?:^|\/)pg(\d+)(?:[-_.]|$).*\.epub$/i.exec(key);
  return pgMatch?.[1];
}

console.log(`Quét ${store.describe()} (prefix "${prefix}")…`);
const byId = new Map<string, string>();
let scanned = 0;

for await (const key of store.list(prefix)) {
  scanned++;
  if (!key.toLowerCase().endsWith(".epub")) continue;
  const id = extractBookId(key);
  if (!id || (only && !only.has(id))) continue;

  const prev = byId.get(id);
  // Nếu cùng id có cả bản gốc lẫn bản _vi.epub thì ưu tiên bản _vi.epub
  if (!prev || (/_vi\.epub$/i.test(key) && !/_vi\.epub$/i.test(prev))) {
    byId.set(id, key);
  }
}

const ids = [...byId.keys()].sort((a, b) => Number(a) - Number(b));
const lines = [
  `-- Tự động sinh bởi pnpm sync:epubs (${ids.length} cuốn từ ${store.describe()})`,
  ...ids.map((id) => {
    const key = byId.get(id)!;
    const isEnOnly = /_en\.epub$/i.test(key);
    const lang = isEnOnly ? "en" : "vi";
    const hasVi = isEnOnly ? 0 : 1;
    return `UPDATE books SET epub_key = '${esc(key)}', language = '${lang}', has_vi = ${hasVi}, chapter_count = CASE WHEN chapter_count = 0 THEN 1 ELSE chapter_count END WHERE id = '${esc(id)}' AND (epub_key != '${esc(key)}' OR has_vi != ${hasVi} OR language != '${lang}');`;
  }),
];

await mkdir(dirname(outFile), { recursive: true });
await writeFile(outFile, `${lines.join("\n")}\n`, "utf8");

console.log(`Đã quét ${scanned} object, tìm thấy ${ids.length} sách .epub → ghi ${outFile}`);
console.log(`Chạy tiếp lệnh sau để cập nhật D1:`);
console.log(`  cd apps/web && npx wrangler d1 execute learnixy-reader --remote --file ../../${outFile}`);
