import { getContentSource } from "@/lib/server/content-source";
import { getGuard } from "@/lib/server/guard-runtime";
import { badRequest, json, notFound } from "@/lib/server/http";

export async function GET(req: Request) {
  const blocked = await (await getGuard()).check(req);
  if (blocked) return blocked;
  const w = new URL(req.url).searchParams.get("w")?.trim();
  if (!w || w.length > 64) return badRequest("Thiếu tham số w");
  const entry = await (await getContentSource()).lookupWord(w);
  return entry ? json(entry, "private, max-age=86400") : notFound("Không có trong từ điển");
}
