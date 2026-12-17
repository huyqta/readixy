import { Inter, Literata, Lora, Merriweather } from "next/font/google";
import type { FontFamily } from "./settings";

// Tất cả font đều có subset tiếng Việt.
export const inter = Inter({ subsets: ["latin", "vietnamese"], variable: "--font-inter", display: "swap" });
export const literata = Literata({ subsets: ["latin", "vietnamese"], variable: "--font-literata", display: "swap" });
export const lora = Lora({ subsets: ["latin", "vietnamese"], variable: "--font-lora", display: "swap" });
export const merriweather = Merriweather({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "700"],
  variable: "--font-merriweather",
  display: "swap",
});

export const fontVariables = [inter, literata, lora, merriweather].map((f) => f.variable).join(" ");

export const FONT_STACKS: Record<FontFamily, { label: string; css: string }> = {
  literata: { label: "Literata", css: "var(--font-literata), Georgia, serif" },
  lora: { label: "Lora", css: "var(--font-lora), Georgia, serif" },
  merriweather: { label: "Merriweather", css: "var(--font-merriweather), Georgia, serif" },
  inter: { label: "Inter", css: "var(--font-inter), system-ui, sans-serif" },
};
