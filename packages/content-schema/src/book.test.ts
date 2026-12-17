import { describe, expect, it } from "vitest";
import { chapterSchema, manifestSchema, toBookSummary } from "./book";
import { dictEntrySchema } from "./dictionary";

const manifest = {
  schema_version: 1,
  book_id: "pg-11",
  title: { en: "Alice", vi: "Alice" },
  chapters: [{ index: 0, id: "c1", title: { en: "One" }, path: "chapters/0.json" }],
};

describe("manifestSchema", () => {
  it("chấp nhận manifest hợp lệ và điền mặc định", () => {
    const m = manifestSchema.parse(manifest);
    expect(m.categories).toEqual([]);
    expect(toBookSummary(m).chapterCount).toBe(1);
  });

  it("từ chối index chương không liên tục", () => {
    const bad = { ...manifest, chapters: [{ ...manifest.chapters[0], index: 2 }] };
    expect(manifestSchema.safeParse(bad).success).toBe(false);
  });

  it("từ chối book_id có ký tự lạ", () => {
    expect(manifestSchema.safeParse({ ...manifest, book_id: "PG 11" }).success).toBe(false);
  });
});

describe("chapterSchema", () => {
  const base = { schema_version: 1, book_id: "pg-11", index: 0 };

  it("bắt paragraph id trùng", () => {
    const r = chapterSchema.safeParse({
      ...base,
      paragraphs: [
        { id: "p1", en: "A." },
        { id: "p1", en: "B." },
      ],
    });
    expect(r.success).toBe(false);
  });

  it("bắt offset câu vượt độ dài đoạn", () => {
    const r = chapterSchema.safeParse({
      ...base,
      paragraphs: [{ id: "p1", en: "Hi.", sentences: { en: [[0, 10]] } }],
    });
    expect(r.success).toBe(false);
  });

  it("type mặc định là text", () => {
    const r = chapterSchema.parse({ ...base, paragraphs: [{ id: "p1", en: "Hi." }] });
    expect(r.paragraphs[0].type).toBe("text");
  });
});

describe("dictEntrySchema", () => {
  it("yêu cầu headword viết thường", () => {
    expect(dictEntrySchema.safeParse({ headword: "Fox", senses: [{ vi: "cáo" }] }).success).toBe(false);
    expect(dictEntrySchema.safeParse({ headword: "fox", senses: [{ vi: "cáo" }] }).success).toBe(true);
  });
});

describe("sách chỉ có bản dịch", () => {
  it("manifest chỉ có title.vi, languages=['vi'] → hasEnglish=false", () => {
    const m = manifestSchema.parse({ ...manifest, title: { vi: "Alice" }, languages: ["vi"] });
    expect(toBookSummary(m)).toMatchObject({ hasEnglish: false, hasTranslation: true });
  });
  it("title rỗng cả hai ngôn ngữ bị từ chối", () => {
    expect(manifestSchema.safeParse({ ...manifest, title: {} }).success).toBe(false);
  });
  it("đoạn chỉ có vi hợp lệ; đoạn trống (không phải separator) bị từ chối", () => {
    const base = { schema_version: 1, book_id: "pg-11", index: 0 };
    expect(chapterSchema.safeParse({ ...base, paragraphs: [{ id: "p1", vi: "Xin chào." }] }).success).toBe(true);
    expect(chapterSchema.safeParse({ ...base, paragraphs: [{ id: "p1" }] }).success).toBe(false);
    expect(chapterSchema.safeParse({ ...base, paragraphs: [{ id: "p1", type: "separator" }] }).success).toBe(true);
  });
});
