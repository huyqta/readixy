import type { MetadataRoute } from "next";

/** Bot lịch sự tránh API; bot không lịch sự đã có guard (lib/server/guard.ts) lo. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", disallow: ["/api/"] }] };
}
