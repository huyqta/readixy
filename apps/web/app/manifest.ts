import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Readixy — Đọc sách song ngữ",
    short_name: "Readixy",
    description: "Đọc kinh điển song ngữ Anh–Việt và nhớ từ vựng tự nhiên.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf8f3",
    theme_color: "#2f6f5e",
    lang: "vi",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
