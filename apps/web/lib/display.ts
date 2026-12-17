import type { BilingualText } from "@readixy/content-schema";

/** Tên hiển thị chính: ưu tiên tiếng Việt. */
export const primaryTitle = (t: BilingualText) => t.vi ?? t.en ?? "";
/** Tên phụ (tiếng Anh) chỉ khi có cả hai. */
export const secondaryTitle = (t: BilingualText) => (t.vi && t.en ? t.en : undefined);
