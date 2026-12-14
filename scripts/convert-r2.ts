/**
 * Chuyển HÀNG LOẠT output pipeline dịch đang nằm trên R2 → sách song ngữ, ghi ngược lên R2.
 * Chạy trên máy người vận hành; dữ liệu đi thẳng R2 ↔ máy này qua API S3 (kết nối có ký),
 * không đi qua app và không cần mở bucket ra internet.
 *
 *   R2_ACCOUNT_ID=… R2_ACCESS_KEY_ID=… R2_SECRET_ACCESS_KEY=… R2_BUCKET=… \
 *   pnpm convert:r2 [--prefix translations/] [--only 11,84] [--force] [--allow-suspect]
 *                   [--concurrency 8] [--dry-run] [--report out/r2-convert] [--local <thư mục giả lập bucket>]
 *
 * Tìm mọi key dạng …/pg<ID>_bundle.json; các batch_*.json CÙNG thư mục là bản dịch của cuốn đó.
 * Ghi: bilingual/<ID>/chapters/<i>.json trước, manifest.json SAU CÙNG (manifest có = cuốn đã xong;
 * chạy lại sẽ bỏ qua cuốn đó trừ khi --force).
 * Không tự sửa D1: in ra <report>/bilingual_keys.sql để bạn xem rồi chạy
 *   wrangler d1 execute learnixy-reader --remote --file out/r2-convert/bilingual_keys.sql
 * Sách có chương lệch → không ghi. Sách "nghi lệch" (kiểm tra căn đoạn) → giữ lại, trừ khi --allow-suspect.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { DirStore, S3Store, type BlobStore } from "./lib/blob-store.ts";
import { BATCH_RE, BUNDLE_RE, bilingualKeySql, convertPipelineBook, type ViChapter } from "./lib/pipeline-convert.ts";

const argv = process.argv.slice(2);
const flag = (name: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const has = (name: string) => argv.includes(`--${name}`);

const prefix = flag("prefix") ?? "";
const only = flag("only") ? new Set(flag("only")!.split(",").map((s) => s.trim())) : undefined;
const force = has("force");
const dryRun = has("dry-run");
const allowSuspect = has("allow-suspect");
const concurrency = Math.max(1, Number(flag("concurrency") ?? 8));
const reportDir = flag("report") ?? "out/r2-convert";
const OUT_PREFIX = "bilingual";

const store: BlobStore = flag("local") ? new DirStore(flag("local")!) : S3Store.fromEnv();

type Status = "converted" | "exists" | "failed" | "suspect" | "error";
interface BookReport {
  id: string;
  source: string;
  status: Status;
  chapters?: number;
  suspectChapters?: number[];
  message?: string;
  failedChapters?: { id: string; error: string }[];
}

/* 1. Khám phá: gom bundle + batch theo thư mục */
console.log(`Quét ${store.describe()} (prefix "${prefix}")…`);
const bundles = new Map<string, string>(); // id → key bundle
const batchesByDir = new Map<string, string[]>();
const dirOf = (k: string) => k.slice(0, k.lastIndexOf("/") + 1);
let scanned = 0;
for await (const key of store.list(prefix)) {
  scanned++;
  if (key.startsWith(`${OUT_PREFIX}/`)) continue;
  const m = key.match(BUNDLE_RE);
  if (m) {
    if (only && !only.has(m[1])) continue;
    if (bundles.has(m[1])) console.warn(`⚠ pg${m[1]} có nhiều bundle; dùng ${bundles.get(m[1])}, bỏ ${key}`);
    else bundles.set(m[1], key);
  } else if (BATCH_RE.test(key)) {
    const d = dirOf(key);
    batchesByDir.set(d, [...(batchesByDir.get(d) ?? []), key]);
  }
}
console.log(`${scanned} key, ${bundles.size} cuốn có bundle.\n`);

/* 2. Chuyển từng cuốn, chạy song song có giới hạn */
async function convertOne(id: string, bundleKey: string): Promise<BookReport> {
  const base: BookReport = { id, source: dirOf(bundleKey), status: "error" };
  const outPrefix = `${OUT_PREFIX}/${id}`;
  if (!force && (await store.exists(`${outPrefix}/manifest.json`))) return { ...base, status: "exists" };

  const batchKeys = (batchesByDir.get(dirOf(bundleKey)) ?? []).sort();
  if (!batchKeys.length) return { ...base, status: "failed", message: "không có batch_*.json cạnh bundle" };
  const en = JSON.parse((await store.getText(bundleKey)) ?? "null");
  const batches: ViChapter[][] = [];
  for (const k of batchKeys) batches.push(JSON.parse((await store.getText(k)) ?? "[]"));

  const r = convertPipelineBook({ bookId: id, en, batches });
  if (!r.ok) {
    return {
      ...base,
      status: "failed",
      message: r.error,
      failedChapters: r.log.filter((l) => l.error).map((l) => ({ id: l.sourceId, error: l.error! })),
    };
  }
  if (r.suspectChapters.length && !allowSuspect) {
    return { ...base, status: "suspect", chapters: r.chapters.length, suspectChapters: r.suspectChapters, message: "nghi lệch đoạn — xem tay rồi chạy lại với --only và --allow-suspect" };
  }
  if (!dryRun) {
    for (const c of r.chapters) await store.put(`${outPrefix}/chapters/${c.index}.json`, JSON.stringify(c), "application/json; charset=utf-8");
    await store.put(`${outPrefix}/manifest.json`, JSON.stringify(r.manifest), "application/json; charset=utf-8");
  }
  return { ...base, status: "converted", chapters: r.chapters.length, suspectChapters: r.suspectChapters };
}

const queue = [...bundles.entries()].sort((a, b) => Number(a[0]) - Number(b[0]));
const reports: BookReport[] = [];
let done = 0;
const icon: Record<Status, string> = { converted: "✓", exists: "·", failed: "✗", suspect: "⚠", error: "✗" };
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [id, key] = next;
      let rep: BookReport;
      try {
        rep = await convertOne(id, key);
      } catch (err) {
        // lỗi một cuốn (JSON hỏng, mạng…) không được làm dừng cả lượt chạy
        rep = { id, source: dirOf(key), status: "error", message: (err as Error).message };
      }
      reports.push(rep);
      done++;
      console.log(`[${done}/${bundles.size}] ${icon[rep.status]} pg${id} ${rep.status}${rep.chapters ? ` (${rep.chapters} chương)` : ""}${rep.message ? ` — ${rep.message}` : ""}`);
    }
  }),
);

/* 3. Báo cáo + SQL cho D1 */
reports.sort((a, b) => Number(a.id) - Number(b.id));
const ready = reports.filter((r) => r.status === "converted" || r.status === "exists");
const count = (s: Status) => reports.filter((r) => r.status === s).length;
await mkdir(reportDir, { recursive: true });
await writeFile(join(reportDir, "report.json"), JSON.stringify({ at: new Date().toISOString(), store: store.describe(), dryRun, reports }, null, 2) + "\n");
if (!dryRun) {
  await writeFile(join(reportDir, "bilingual_keys.sql"), ready.map((r) => bilingualKeySql(r.id, `${OUT_PREFIX}/${r.id}`)).join("\n") + "\n");
}
console.log(
  `\n${dryRun ? "(dry-run) " : ""}Chuyển mới ${count("converted")} · đã có ${count("exists")} · nghi lệch ${count("suspect")} · lệch chương ${count("failed")} · lỗi ${count("error")}`,
);
console.log(`Báo cáo: ${join(reportDir, "report.json")}`);
if (!dryRun && ready.length) {
  console.log(`D1: wrangler d1 execute learnixy-reader --remote --file ${join(reportDir, "bilingual_keys.sql")}`);
}
if (count("error")) process.exitCode = 1;
