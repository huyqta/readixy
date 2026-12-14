import { getContentSource } from "@/lib/server/content-source";
import { json, notFound } from "@/lib/server/http";

export async function GET(_req: Request, ctx: RouteContext<"/api/books/[bookId]">) {
  const { bookId } = await ctx.params;
  const manifest = await (await getContentSource()).getManifest(bookId);
  return manifest ? json(manifest) : notFound("Không tìm thấy sách");
}
