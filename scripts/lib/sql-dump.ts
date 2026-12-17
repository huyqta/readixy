/**
 * Sinh câu INSERT cho D1 mà KHÔNG câu nào vượt giới hạn độ dài câu lệnh của D1 (lỗi SQLITE_TOOBIG).
 * Giá trị lấy từ SQLite bằng quote(col) — đã là literal SQL hợp lệ ('text', X'blob', NULL, số).
 * Dòng quá dài: chèn trước với các chuỗi lớn để rỗng, rồi nối dần bằng
 *   UPDATE "t" SET "c" = "c" || '…' WHERE rowid = N;
 */

/** Giới hạn an toàn (byte UTF-8) cho một câu — D1 cho tối đa 100 KB. */
export const MAX_STATEMENT_BYTES = 90_000;
/** Độ dài một mẩu chuỗi khi nối dần (ký tự; ≤ 4 byte/ký tự → < 90 KB kể cả phần đầu câu). */
export const CHUNK_CHARS = 20_000;

export const ident = (name: string) => `"${name.replace(/"/g, '""')}"`;
const bytes = (s: string) => Buffer.byteLength(s, "utf8");

/** Cắt chuỗi theo ký tự Unicode (không xé đôi cặp surrogate của emoji). */
export function splitText(text: string, size = CHUNK_CHARS): string[] {
  const chars = Array.from(text);
  const out: string[] = [];
  for (let i = 0; i < chars.length; i += size) out.push(chars.slice(i, i + size).join(""));
  return out;
}

const quoteText = (s: string) => `'${s.replace(/'/g, "''")}'`;
const isTextLiteral = (lit: string) => lit.length >= 2 && lit.startsWith("'") && lit.endsWith("'");
const unquoteText = (lit: string) => lit.slice(1, -1).replace(/''/g, "'");

/**
 * Các câu lệnh để tạo lại một dòng.
 * @param literals giá trị quote(col) theo đúng thứ tự `columns`
 */
export function rowStatements(table: string, columns: string[], rowid: number, literals: string[], max = MAX_STATEMENT_BYTES): string[] {
  const insert = (lits: string[]) =>
    `INSERT INTO ${ident(table)} (rowid, ${columns.map(ident).join(", ")}) VALUES (${rowid}, ${lits.join(", ")});`;
  const full = insert(literals);
  if (bytes(full) <= max) return [full];

  // Chuỗi lớn → để '' trong INSERT rồi nối dần. Literal không phải chuỗi mà vẫn quá lớn (blob khổng lồ) thì chịu.
  const big = literals.map((lit, i) => (isTextLiteral(lit) && bytes(lit) > 1_000 ? i : -1)).filter((i) => i >= 0);
  const head = insert(literals.map((lit, i) => (big.includes(i) ? "''" : lit)));
  if (bytes(head) > max) {
    throw new Error(`Dòng rowid=${rowid} của ${table} có giá trị không phải chuỗi quá lớn (${bytes(head)} byte) — không tách được`);
  }
  const out = [head];
  for (const i of big) {
    for (const part of splitText(unquoteText(literals[i]))) {
      const stmt = `UPDATE ${ident(table)} SET ${ident(columns[i])} = ${ident(columns[i])} || ${quoteText(part)} WHERE rowid = ${rowid};`;
      if (bytes(stmt) > max) throw new Error(`Không tách đủ nhỏ được dòng rowid=${rowid} của ${table}`);
      out.push(stmt);
    }
  }
  return out;
}

/** CREATE TABLE/INDEX/TRIGGER → thêm IF NOT EXISTS (chạy lại sau lần import hỏng không bị "already exists"). */
export function ifNotExists(sql: string): string {
  if (/^\s*CREATE\s+(?:UNIQUE\s+)?(?:TABLE|INDEX|TRIGGER)\s+IF\s+NOT\s+EXISTS/i.test(sql)) return sql;
  return sql.replace(/^(\s*CREATE\s+(?:UNIQUE\s+)?(?:TABLE|INDEX|TRIGGER))\s+/i, "$1 IF NOT EXISTS ");
}

/** Câu SELECT đọc một trang dữ liệu dưới dạng literal (keyset theo rowid, không dùng OFFSET). */
export function pageQuery(table: string, columns: string[], afterRowid: number, limit: number): string {
  const cols = columns.map((c) => `quote(${ident(c)}) AS ${ident(c)}`).join(", ");
  return `SELECT rowid AS __rid, ${cols} FROM ${ident(table)} WHERE rowid > ${afterRowid} ORDER BY rowid LIMIT ${limit}`;
}
