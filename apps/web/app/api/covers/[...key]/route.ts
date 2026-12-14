import { NextResponse } from "next/server";

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif" };

/** Ảnh bìa từ R2 (bucket không public). Chỉ phục vụ file ảnh. */
export async function GET(_req: Request, ctx: RouteContext<"/api/covers/[...key]">) {
  const key = (await ctx.params).key.join("/");
  const type = TYPES[key.split(".").pop()?.toLowerCase() ?? ""];
  if (!type || key.includes("..")) return NextResponse.json({ error: "Không hợp lệ" }, { status: 400 });
  if ((process.env.CONTENT_SOURCE ?? "sample") !== "cloudflare") return NextResponse.json({ error: "Không có" }, { status: 404 });
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env } = await getCloudflareContext({ async: true });
  const obj = await (env as unknown as { BOOKS: { get(k: string): Promise<{ body: ReadableStream } | null> } }).BOOKS.get(key);
  if (!obj) return NextResponse.json({ error: "Không có" }, { status: 404 });
  return new Response(obj.body, {
    headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400, s-maxage=2592000, immutable" },
  });
}
