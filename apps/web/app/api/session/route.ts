import { getGuard } from "@/lib/server/guard-runtime";

/** Cấp phiên đọc (cookie HttpOnly) cho chính trang Readixy — xem lib/server/guard.ts. */
export async function POST(req: Request) {
  return (await getGuard()).issue(req);
}
