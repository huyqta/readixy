import { getContentSource } from "@/lib/server/content-source";
import { getGuard } from "@/lib/server/guard-runtime";
import { json } from "@/lib/server/http";

/** Toàn bộ từ điển (~5.000 mục) — client tải 1 lần vào IndexedDB để tra offline tức thì. */
export async function GET(req: Request) {
  const blocked = await (await getGuard()).check(req);
  if (blocked) return blocked;
  return json(await (await getContentSource()).getDictionaryBundle(), "private, max-age=86400");
}
