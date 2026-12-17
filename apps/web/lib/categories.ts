export const BOOK_CATEGORIES = [
  { id: "literature", label: "Văn học & Tiểu thuyết" },
  { id: "children", label: "Thiếu nhi & Ngụ ngôn" },
  { id: "poetry-drama", label: "Thơ & Kịch" },
  { id: "philosophy", label: "Triết học & Tôn giáo" },
  { id: "history-society", label: "Lịch sử & Xã hội" },
  { id: "science-art", label: "Khoa học & Nghệ thuật" },
] as const;

export type BookCategoryId = (typeof BOOK_CATEGORIES)[number]["id"];

const CATEGORY_IDS = new Set<string>(BOOK_CATEGORIES.map((c) => c.id));

export function isBookCategory(value: string): value is BookCategoryId {
  return CATEGORY_IDS.has(value);
}

/**
 * Suy ra danh sách thể loại từ `loc_class` (Library of Congress) và `subjects_json` trong D1.
 */
export function categoriesFromMetadata(locClass?: string, subjectsJson?: string): BookCategoryId[] {
  const loc = locClass?.trim().toUpperCase() ?? "";
  let subjects = "";
  if (subjectsJson) {
    try {
      const parsed = JSON.parse(subjectsJson);
      subjects = Array.isArray(parsed) ? parsed.join(" | ") : String(subjectsJson);
    } catch {
      subjects = subjectsJson;
    }
  }

  const out = new Set<BookCategoryId>();
  const locPrefix = loc.split(/[:;\s]/)[0] ?? "";

  if (/^PZ\b/.test(locPrefix) || /\b(juvenile|children|fairy tales|fables)\b/i.test(subjects)) {
    out.add("children");
  }
  if (/\b(poetry|poems|drama|plays|tragedies|comedies)\b/i.test(subjects)) {
    out.add("poetry-drama");
  }
  if (/^B/.test(locPrefix) || /\b(philosophy|religion|bible|buddhism|ethics|theology)\b/i.test(subjects)) {
    out.add("philosophy");
  }
  if (/^[CDEFHJKU]/.test(locPrefix)) {
    out.add("history-society");
  }
  if (/^[QMNRST]/.test(locPrefix)) {
    out.add("science-art");
  }
  if (/^P/.test(locPrefix) || /\b(fiction|stories|tales|novels|romances|literature)\b/i.test(subjects)) {
    out.add("literature");
  }

  return [...out];
}
