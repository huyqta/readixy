/**
 * Sinh JSON Schema từ Zod để pipeline (Python, Node…) tự kiểm tra trước khi xuất.
 * Lưu ý: các ràng buộc chéo (id đoạn không trùng, offset câu hợp lệ, index liên tục)
 * KHÔNG biểu diễn được trong JSON Schema — chạy thêm `pnpm validate:content <dir>`.
 *   pnpm tsx scripts/export-json-schema.ts
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { chapterSchema, manifestSchema } from "../packages/content-schema/src/index.ts";

const out = join(import.meta.dirname, "..", "packages", "content-schema", "json-schema");
await mkdir(out, { recursive: true });
for (const [name, schema] of [["manifest", manifestSchema], ["chapter", chapterSchema]] as const) {
  const json = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  await writeFile(join(out, `${name}.schema.json`), JSON.stringify({ title: `Readixy ${name}`, ...json }, null, 2) + "\n");
}
console.log(`Đã ghi JSON Schema vào ${out}`);
