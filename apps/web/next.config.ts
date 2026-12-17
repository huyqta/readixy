import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

const nextConfig: NextConfig = {
  // Monorepo: cho phép import dữ liệu mẫu (samples/) và package dùng chung ở thư mục gốc.
  turbopack: { root: fileURLToPath(new URL("../..", import.meta.url)) },
  transpilePackages: ["@readixy/content-schema"],
};

export default nextConfig;

// Chỉ khi chạy `next dev` với CONTENT_SOURCE=cloudflare: nạp binding R2/D1 cục bộ qua wrangler.
if (process.env.NODE_ENV === "development" && process.env.CONTENT_SOURCE === "cloudflare") {
  import("@opennextjs/cloudflare").then((m) => m.initOpenNextCloudflareForDev());
}
