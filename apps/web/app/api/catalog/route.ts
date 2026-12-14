import { cefrLevelSchema } from "@readixy/content-schema";
import { getContentSource } from "@/lib/server/content-source";
import { badRequest, json } from "@/lib/server/http";

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const level = p.get("level") ? cefrLevelSchema.safeParse(p.get("level")) : null;
  if (level && !level.success) return badRequest("level không hợp lệ");
  const source = await getContentSource();
  const books = await source.listCatalog({
    q: p.get("q") ?? undefined,
    level: level?.data,
    limit: Math.min(Number(p.get("limit") ?? 50) || 50, 100),
    offset: Number(p.get("offset") ?? 0) || 0,
  });
  return json(books, "public, max-age=300, s-maxage=3600");
}
