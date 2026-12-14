/**
 * Chuyển một database D1 sang account Cloudflare khác (export → create → import → so số dòng).
 *
 *   pnpm d1:move --from <account nguồn> --to <account đích> [--db vocabulary] [--tables a,b] [--add]
 *                [--check] [--keep-file] [--no-update-config]
 * - --add: chép thêm các bảng CHƯA có vào database đích đã có dữ liệu (bảng đã có thì từ chối).
 *
 * - Dùng wrangler cài trong repo (apps/web), gọi thẳng bằng node — không qua lối tắt npx/.bin
 *   (lối tắt này hỏng trên shell MSYS2/Git Bash của Windows).
 * - Mỗi account đăng nhập vào một "auth profile" riêng của wrangler (readixy-src / readixy-dst):
 *   lần đầu trình duyệt mở để đăng nhập, các lần sau dùng lại, không phải logout/login qua lại.
 * - Không ghi đè database đã có dữ liệu ở account đích. Database nguồn chỉ bị ĐỌC (không export, không khoá).
 * - Dòng có giá trị quá lớn được tách thành nhiều câu để không vượt giới hạn câu lệnh của D1.
 * - --check: chỉ kiểm tra đăng nhập + đếm dòng, không export/import.
 * - Xong thì tự điền database_id mới vào apps/web/wrangler.jsonc (tắt bằng --no-update-config).
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ident, ifNotExists, pageQuery, rowStatements } from "./lib/sql-dump.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const flag = (name: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const has = (name: string) => argv.includes(`--${name}`);

const from = flag("from");
const to = flag("to");
const db = flag("db") ?? "vocabulary";
const ACCOUNT_RE = /^[0-9a-f]{32}$/;
if (!from || !to || !ACCOUNT_RE.test(from) || !ACCOUNT_RE.test(to)) {
  console.error("Cách dùng: pnpm d1:move --from <account id nguồn> --to <account id đích> [--db vocabulary] [--check]");
  console.error("Account id: 32 ký tự hex, là đoạn ngay sau dash.cloudflare.com/ trên thanh địa chỉ.");
  process.exit(2);
}
if (from === to) {
  console.error("--from và --to trùng nhau.");
  process.exit(2);
}

// Wrangler: WRANGLER_JS cho phép thay bằng bản giả khi test.
const wranglerJs =
  process.env.WRANGLER_JS ?? join(dirname(createRequire(join(ROOT, "apps/web/package.json")).resolve("wrangler/package.json")), "bin/wrangler.js");

// Chạy wrangler ở thư mục trống: nếu chạy trong apps/web, wrangler sẽ lấy database_id từ
// wrangler.jsonc thay vì tìm theo tên trong account → nhầm database.
const WORK = join(tmpdir(), "readixy-d1-move");
mkdirSync(WORK, { recursive: true });
const sqlFile = join(WORK, `${db}-${from.slice(0, 8)}.sql`);

if (process.env.CLOUDFLARE_API_TOKEN) {
  console.warn("⚠ Đang có biến CLOUDFLARE_API_TOKEN — wrangler sẽ dùng token này thay cho đăng nhập. Xoá biến nếu gặp lỗi quyền.\n");
}

interface Side {
  label: string;
  account: string;
  profile: string;
}
const SRC: Side = { label: "nguồn", account: from, profile: "readixy-src" };
const DST: Side = { label: "đích", account: to, profile: "readixy-dst" };

function wrangler(side: Side | null, args: string[], opts: { inherit?: boolean } = {}) {
  const r = spawnSync(process.execPath, [wranglerJs, ...args, ...(side ? ["--profile", side.profile] : [])], {
    cwd: WORK,
    env: { ...process.env, ...(side ? { CLOUDFLARE_ACCOUNT_ID: side.account } : {}), WRANGLER_SEND_METRICS: "false" },
    encoding: "utf8",
    stdio: opts.inherit ? "inherit" : "pipe",
    maxBuffer: 256 * 1024 * 1024,
  });
  return { ok: r.status === 0, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

function json<T>(side: Side, args: string[]): T {
  const r = wrangler(side, [...args, "--json"]);
  if (!r.ok) throw new Error(`wrangler ${args.join(" ")} (account ${side.label}) lỗi:\n${(r.stderr || r.stdout).trim()}`);
  return parseJsonOutput<T>(r.stdout);
}

/**
 * wrangler có thể in cảnh báo trước JSON, vd. "▲ [WARNING] Proxy…" — chính cảnh báo cũng chứa "[".
 * Thử parse từ mỗi dòng bắt đầu bằng [ hoặc { cho tới khi được.
 */
export function parseJsonOutput<T>(stdout: string): T {
  const lines = stdout.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*[[{]/.test(lines[i])) continue;
    try {
      return JSON.parse(lines.slice(i).join("\n")) as T;
    } catch {
      /* chưa phải chỗ JSON bắt đầu */
    }
  }
  throw new Error(`Không đọc được JSON từ wrangler:\n${stdout.slice(0, 500)}`);
}

interface DbInfo {
  uuid: string;
  name: string;
}

/** Bảo đảm profile đăng nhập được account; trả danh sách database của account. */
function ensureAccess(side: Side): DbInfo[] {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return json<DbInfo[]>(side, ["d1", "list"]);
    } catch (err) {
      if (attempt === 1) {
        console.error(`\n✗ Profile ${side.profile} vẫn không vào được account ${side.label} (${side.account}).`);
        console.error("  Kiểm tra lại account id, và email bạn vừa đăng nhập có phải thành viên account đó không.");
        console.error(`  Đăng nhập lại profile: node "${wranglerJs}" auth create ${side.profile}`);
        console.error(`  Chi tiết: ${(err as Error).message.split("\n").slice(-3).join(" ")}`);
        process.exit(1);
      }
      console.log(`\n→ Cần đăng nhập account ${side.label} (${side.account}) vào profile "${side.profile}".`);
      console.log("  Trình duyệt sẽ mở trang đăng nhập Cloudflare: hãy đăng nhập bằng EMAIL CÓ QUYỀN với account này.");
      console.log("  (Nếu trình duyệt tự vào email khác: đăng xuất dash.cloudflare.com, hoặc mở link in ra trong cửa sổ ẩn danh.)\n");
      const r = wrangler(null, ["auth", "create", side.profile], { inherit: true });
      if (!r.ok) {
        console.error("✗ Đăng nhập không thành công.");
        process.exit(1);
      }
    }
  }
  throw new Error("unreachable");
}

interface ExecResult {
  results: Record<string, unknown>[];
}
/** Chạy 1 hoặc nhiều câu (ngăn bởi ";") trong một lần gọi; trả kết quả của từng câu. */
const queryAll = (side: Side, sql: string) =>
  json<ExecResult[]>(side, ["d1", "execute", db, "--remote", "--yes", "--command", sql]).map((r) => r.results ?? []);
const query = (side: Side, sql: string) => queryAll(side, sql).at(-1) ?? [];

interface TableInfo {
  name: string;
  sql: string;
}
function tables(side: Side): TableInfo[] {
  return query(
    side,
    "SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name",
  ) as unknown as TableInfo[];
}
function counts(side: Side, names: string[]): Map<string, number> {
  if (!names.length) return new Map();
  // Mỗi bảng một câu riêng: D1 giới hạn số vế UNION trong một câu (lỗi "too many terms in compound SELECT").
  const sql = names.map((n) => `SELECT '${n.replace(/'/g, "''")}' AS t, COUNT(*) AS n FROM "${n.replace(/"/g, '""')}"`).join("; ");
  return new Map(queryAll(side, sql).flat().map((r) => [String(r.t), Number(r.n)]));
}

/* 1. Nguồn */
console.log(`Chuyển D1 "${db}": account ${from} → ${to}\n`);
const srcDbs = ensureAccess(SRC);
if (!srcDbs.some((d) => d.name === db)) {
  console.error(`✗ Account nguồn không có database "${db}". Có: ${srcDbs.map((d) => d.name).join(", ") || "(trống)"}`);
  process.exit(1);
}
const srcTables = tables(SRC);
// Bảng ảo (vd. FTS5) không export được sang D1 → bỏ chúng và bảng phụ của chúng, tạo lại sau.
const virtual = srcTables.filter((t) => /^CREATE\s+VIRTUAL\s+TABLE/i.test(t.sql ?? ""));
const isShadow = (n: string) => virtual.some((v) => n.startsWith(`${v.name}_`));
const allReal = srcTables.filter((t) => !virtual.includes(t) && !isShadow(t.name)).map((t) => t.name);
// --tables a,b: chỉ chuyển các bảng này (vd. chỉ từ điển, bỏ dữ liệu người dùng của app khác)
const only = flag("tables")?.split(",").map((t) => t.trim()).filter(Boolean);
const unknown = only?.filter((t) => !allReal.includes(t) && !virtual.some((v) => v.name === t)) ?? [];
if (unknown.length) {
  console.error(`✗ Không có bảng: ${unknown.join(", ")}. Các bảng hiện có: ${[...allReal, ...virtual.map((v) => v.name)].join(", ")}`);
  process.exit(2);
}
const realTables = only ? allReal.filter((t) => only.includes(t)) : allReal;
const movedVirtual = only ? virtual.filter((v) => only.includes(v.name)) : virtual;
const srcCounts = counts(SRC, realTables);
console.log(`✓ Nguồn: ${allReal.length} bảng${only ? ` — chỉ chuyển ${realTables.length}` : ""}`);
for (const t of realTables) console.log(`    ${t}: ${srcCounts.get(t)} dòng`);
for (const t of allReal.filter((t) => !realTables.includes(t))) console.log(`    (bỏ qua) ${t}`);
if (movedVirtual.length) console.log(`  ⚠ Bảng ảo (sẽ tạo lại, cần kiểm tra dữ liệu): ${movedVirtual.map((v) => v.name).join(", ")}`);

/* 2. Đích */
const dstDbs = ensureAccess(DST);
const existing = dstDbs.find((d) => d.name === db);
const addMode = has("add");
let filled = false;
if (existing) {
  const dstTables = tables(DST).map((t) => t.name);
  filled = [...counts(DST, dstTables).values()].some((n) => n > 0);
  if (filled && !addMode) {
    console.error(`\n✗ Account đích đã có database "${db}" (${existing.uuid}) CÓ dữ liệu. Không ghi đè.`);
    console.error("  Chép thêm bảng CHƯA có ở đích: thêm --add và --tables <các bảng mới>.");
    console.error("  Muốn làm lại từ đầu: xoá database đích trên dashboard rồi chạy lại.");
    process.exit(1);
  }
  // --add: chỉ thêm bảng mới, không bao giờ đụng vào bảng đã có ở đích
  const clash = [...realTables, ...movedVirtual.map((v) => v.name)].filter((t) => dstTables.includes(t));
  if (addMode && clash.length) {
    console.error(`\n✗ Đích đã có bảng: ${clash.join(", ")}. --add chỉ chép bảng chưa có — bỏ chúng khỏi --tables.`);
    process.exit(1);
  }
}
console.log(
  `✓ Đích: đăng nhập được${existing ? `, đã có database "${db}" (${existing.uuid})${filled ? " — chỉ THÊM bảng mới" : " trống — sẽ import vào đó"}` : ""}`,
);

if (has("check")) {
  console.log("\n(--check) Đăng nhập cả hai account ổn. Chạy lại không có --check để chuyển.");
  process.exit(0);
}

/* 3. Đọc dữ liệu nguồn → file SQL tự sinh */
// Không dùng `wrangler d1 export`: file của nó có câu INSERT dài hơn giới hạn D1 (SQLITE_TOOBIG) khi một dòng
// chứa JSON lớn, và nó khoá database nguồn trong lúc export. Ở đây chỉ ĐỌC nguồn theo từng trang.
console.log(`\n→ Đọc dữ liệu nguồn (chỉ đọc, database nguồn vẫn phục vụ bình thường)…`);
// Thứ tự: TẤT CẢ bảng → dữ liệu → index/trigger. Tạo hết bảng trước để khoá ngoại (D1 bật mặc định)
// luôn tìm thấy bảng cha, dù bảng con đứng trước trong danh sách.
const out: string[] = ["PRAGMA defer_foreign_keys = true;"];
const extrasOut: string[] = [];
let splitRows = 0;
for (const t of realTables) {
  const info = srcTables.find((x) => x.name === t)!;
  if (/WITHOUT\s+ROWID/i.test(info.sql)) {
    console.error(`✗ Bảng ${t} là WITHOUT ROWID — script chưa hỗ trợ. Bỏ nó khỏi --tables.`);
    process.exit(1);
  }
  out.push(`${ifNotExists(info.sql)};`);
}
for (const t of realTables) {
  const columns = (query(SRC, `PRAGMA table_info(${ident(t)})`) as { name: string }[]).map((c) => String(c.name));
  let after = Number.MIN_SAFE_INTEGER;
  let pageSize = 200;
  let n = 0;
  for (;;) {
    let rows: Record<string, unknown>[];
    try {
      rows = query(SRC, pageQuery(t, columns, after, pageSize));
    } catch (err) {
      // trang quá lớn (nhiều dòng JSON to) → giảm kích thước trang
      if (pageSize > 5) {
        pageSize = Math.max(5, Math.floor(pageSize / 4));
        continue;
      }
      throw err;
    }
    if (!rows.length) break;
    for (const r of rows) {
      const stmts = rowStatements(t, columns, Number(r.__rid), columns.map((c) => String(r[c])));
      if (stmts.length > 1) splitRows++;
      out.push(...stmts);
    }
    n += rows.length;
    after = Number(rows.at(-1)!.__rid);
    process.stdout.write(`\r    ${t}: ${n}/${srcCounts.get(t)} dòng`);
  }
  process.stdout.write("\n");
  // index & trigger của bảng: tạo SAU khi nạp dữ liệu (nhanh hơn)
  const extras = query(SRC, `SELECT sql FROM sqlite_master WHERE tbl_name = '${t.replace(/'/g, "''")}' AND type IN ('index', 'trigger') AND sql IS NOT NULL`);
  for (const e of extras) extrasOut.push(`${ifNotExists(String(e.sql))};`);
}
out.push(...extrasOut);
writeFileSync(sqlFile, out.join("\n") + "\n");
console.log(`✓ File SQL: ${(statSync(sqlFile).size / 1024 / 1024).toFixed(1)} MB${splitRows ? ` (${splitRows} dòng lớn được tách nhỏ)` : ""}`);

/* 4. Create + import */
let uuid = existing?.uuid;
if (!uuid) {
  const c = wrangler(DST, ["d1", "create", db], { inherit: true });
  if (!c.ok) {
    console.error("✗ Không tạo được database ở account đích.");
    process.exit(1);
  }
  uuid = json<DbInfo[]>(DST, ["d1", "list"]).find((d) => d.name === db)?.uuid;
  if (!uuid) throw new Error("Đã tạo database nhưng không tìm thấy id");
}
console.log(`\n→ Import vào ${db} (${uuid})…`);
const im = wrangler(DST, ["d1", "execute", db, "--remote", "--file", sqlFile, "--yes"], { inherit: true });
if (!im.ok) {
  console.error(`✗ Import thất bại. Khi lỗi, D1 trả database đích ${uuid} về trạng thái trước import — sửa lỗi rồi chạy lại.`);
  process.exit(1);
}
for (const v of movedVirtual) {
  query(DST, v.sql);
  // FTS5 dùng content từ bảng khác: dựng lại chỉ mục từ bảng đó
  if (/content\s*=/i.test(v.sql)) query(DST, `INSERT INTO "${v.name}"("${v.name}") VALUES ('rebuild')`);
}

/* 5. So số dòng */
const dstCounts = counts(DST, realTables);
const diff = realTables.filter((t) => srcCounts.get(t) !== dstCounts.get(t));
console.log("");
for (const t of realTables) console.log(`  ${diff.includes(t) ? "✗" : "✓"} ${t}: nguồn ${srcCounts.get(t)} · đích ${dstCounts.get(t)}`);
if (diff.length) {
  console.error(`\n✗ Số dòng lệch ở ${diff.length} bảng — chưa dùng database đích. File export: ${sqlFile}`);
  process.exit(1);
}
const selfContained = movedVirtual.filter((v) => !/content\s*=/i.test(v.sql));
if (selfContained.length) {
  console.warn(`⚠ Đã tạo lại bảng ảo ${selfContained.map((v) => v.name).join(", ")} nhưng đang TRỐNG (bảng tự chứa dữ liệu, không export được) — cần nạp lại.`);
}

/* 6. Cấu hình */
const cfg = join(ROOT, "apps/web/wrangler.jsonc");
if (!has("no-update-config") && existsSync(cfg)) {
  const text = readFileSync(cfg, "utf8");
  const re = new RegExp(`("database_name":\\s*"${db}",\\s*"database_id":\\s*")[^"]*(")`);
  if (re.test(text)) {
    writeFileSync(cfg, text.replace(re, `$1${uuid}$2`));
    console.log(`\n✓ Đã điền database_id mới vào apps/web/wrangler.jsonc`);
  }
}
if (!has("keep-file")) rmSync(sqlFile, { force: true });
console.log(`\n✅ Xong. "${db}" ở account đích: ${uuid}`);
console.log("   Database nguồn vẫn nguyên — chỉ xoá sau khi app chạy ổn với database mới.");
