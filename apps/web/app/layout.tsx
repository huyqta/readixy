import type { Metadata, Viewport } from "next";
import { fontVariables } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Readixy — Đọc sách song ngữ, nhớ từ tự nhiên", template: "%s · Readixy" },
  description: "Đọc kinh điển song ngữ Anh–Việt, chạm để tra từ, ôn tập thông minh với FSRS.",
  applicationName: "Readixy",
  appleWebApp: { capable: true, title: "Readixy", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf8f3" },
    { media: "(prefers-color-scheme: dark)", color: "#1c1e21" },
  ],
};

// Đặt theme trước khi vẽ trang để không bị chớp sáng khi người dùng chọn theme tối.
const themeBootstrap = `try{var s=JSON.parse(localStorage.getItem("readixy-settings")||"{}").state||{};var t=s.global&&s.global.theme;if(t)document.documentElement.dataset.theme=t}catch(e){}`;
const swRegister = `if("serviceWorker"in navigator){window.addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){})})}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body className="min-h-dvh font-sans">
        {children}
        <script dangerouslySetInnerHTML={{ __html: swRegister }} />
      </body>
    </html>
  );
}
