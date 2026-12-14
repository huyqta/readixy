import { getContentSource } from "@/lib/server/content-source";
import { getGuard, PRIVATE_CONTENT } from "@/lib/server/guard-runtime";
import { json, notFound } from "@/lib/server/http";

export async function GET(req: Request, ctx: RouteContext<"/api/books/[bookId]">) {
  const blocked = await (await getGuard()).check(req);
  if (blocked) return blocked;
  const { bookId } = await ctx.params;
  const manifest = await (await getContentSource()).getManifest(bookId);
  return manifest ? json(manifest, PRIVATE_CONTENT) : notFound("Không tìm thấy sách");
}
