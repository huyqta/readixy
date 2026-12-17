import { getContentSource } from "@/lib/server/content-source";
import { getGuard, PRIVATE_CONTENT } from "@/lib/server/guard-runtime";
import { badRequest, json, notFound } from "@/lib/server/http";

export async function GET(req: Request, ctx: RouteContext<"/api/books/[bookId]/chapters/[index]">) {
  const { bookId, index } = await ctx.params;
  const i = Number(index);
  if (!Number.isInteger(i) || i < 0) return badRequest("index không hợp lệ");
  // Chương là phần giá trị nhất → cần phiên đọc, giới hạn tốc độ và tính vào hạn mức ngày.
  const blocked = await (await getGuard()).check(req, { chapter: true });
  if (blocked) return blocked;
  const chapter = await (await getContentSource()).getChapter(bookId, i);
  return chapter ? json(chapter, PRIVATE_CONTENT) : notFound("Không tìm thấy chương");
}
