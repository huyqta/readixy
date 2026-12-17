import { NextResponse } from "next/server";

/** Nội dung sách gần như bất biến → cho phép edge/browser cache lâu, revalidate nền. */
export const CACHE_LONG = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";

export const json = (data: unknown, cache = CACHE_LONG) =>
  NextResponse.json(data, { headers: { "Cache-Control": cache, "X-Robots-Tag": "noindex, nofollow" } });

export const notFound = (message = "Không tìm thấy") => NextResponse.json({ error: message }, { status: 404 });
export const badRequest = (message: string) => NextResponse.json({ error: message }, { status: 400 });
