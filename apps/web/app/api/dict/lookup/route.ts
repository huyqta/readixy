import { getContentSource } from "@/lib/server/content-source";
import { badRequest, json, notFound } from "@/lib/server/http";

export async function GET(req: Request) {
  const w = new URL(req.url).searchParams.get("w")?.trim();
  if (!w || w.length > 64) return badRequest("Thiếu tham số w");
  const entry = await (await getContentSource()).lookupWord(w);
  return entry ? json(entry) : notFound("Không có trong từ điển");
}
