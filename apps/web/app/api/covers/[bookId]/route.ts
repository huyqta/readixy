import { NextResponse } from "next/server";
import { COVER_KEY_SQL } from "@/lib/server/cloudflare-source";

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif" };

interface Env {
  BOOKS: { get(k: string): Promise<{ body: ReadableStream } | null> };
  CATALOG_DB: { prepare(sql: string): { bind(...a: unknown[]): { first(): Promise<Record<string, unknown> | null> } } };
}

/**
 * Ảnh bìa từ R2 (bucket private). Nhận MÃ SÁCH chứ không nhận key R2: key lấy từ cột cover_key
 * trong D1, nên route này không thể bị dùng để đọc bất kỳ file nào khác trong bucket.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/covers/[bookId]">) {
  const { bookId } = await ctx.params;
  if ((process.env.CONTENT_SOURCE ?? "sample") !== "cloudflare") return NextResponse.json({ error: "Không có" }, { status: 404 });
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env } = (await getCloudflareContext({ async: true })) as unknown as { env: Env };
  const row = await env.CATALOG_DB.prepare(COVER_KEY_SQL).bind(bookId).first();
  const key = typeof row?.cover_key === "string" ? row.cover_key : "";
  const type = TYPES[key.split(".").pop()?.toLowerCase() ?? ""];
  if (!type) return NextResponse.json({ error: "Không có" }, { status: 404 });
  const obj = await env.BOOKS.get(key);
  if (!obj) return NextResponse.json({ error: "Không có" }, { status: 404 });
  return new Response(obj.body, {
    headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400, s-maxage=2592000" },
  });
}
