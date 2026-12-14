import { getContentSource } from "@/lib/server/content-source";
import { json } from "@/lib/server/http";

/** Toàn bộ từ điển (~5.000 mục) — client tải 1 lần vào IndexedDB để tra offline tức thì. */
export async function GET() {
  return json(await (await getContentSource()).getDictionaryBundle());
}
