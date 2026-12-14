import { getContentSource } from "@/lib/server/content-source";
import { badRequest, json, notFound } from "@/lib/server/http";

export async function GET(_req: Request, ctx: RouteContext<"/api/books/[bookId]/chapters/[index]">) {
  const { bookId, index } = await ctx.params;
  const i = Number(index);
  if (!Number.isInteger(i) || i < 0) return badRequest("index không hợp lệ");
  const chapter = await (await getContentSource()).getChapter(bookId, i);
  return chapter ? json(chapter) : notFound("Không tìm thấy chương");
}
