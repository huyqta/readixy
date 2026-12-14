import { describe, expect, it } from "vitest";
import { createSampleSource, mapCatalogRow, mapDictRow } from "./content-source";

describe("sample source", () => {
  const src = createSampleSource();

  it("lọc catalog theo level và từ khóa (cả tên tiếng Việt)", async () => {
    expect((await src.listCatalog({})).length).toBe(2);
    expect((await src.listCatalog({ level: "B2" })).map((b) => b.bookId)).toEqual(["pride-and-prejudice-sample"]);
    expect((await src.listCatalog({ q: "ngụ ngôn" })).map((b) => b.bookId)).toEqual(["aesop-fables-sample"]);
  });

  it("đọc manifest, chương và tra từ qua forms", async () => {
    expect((await src.getManifest("aesop-fables-sample"))?.chapters.length).toBe(3);
    expect((await src.getChapter("aesop-fables-sample", 1))?.paragraphs[0].id).toBe("c2p0001");
    expect(await src.getChapter("aesop-fables-sample", 9)).toBeNull();
    expect((await src.lookupWord("Hung"))?.headword).toBe("hang");
  });
});

describe("D1 row mappers", () => {
  it("map hàng catalog", () => {
    const b = mapCatalogRow({ book_id: "pg-1", title_en: "A", title_vi: "", categories: '["x"]', chapter_count: 3 });
    expect(b).toMatchObject({ bookId: "pg-1", title: { en: "A", vi: undefined }, categories: ["x"], hasTranslation: false });
  });
  it("map hàng từ điển", () => {
    const e = mapDictRow({ headword: "Fox", senses: '[{"vi":"cáo"}]', pos: '["noun"]', forms: null });
    expect(e).toMatchObject({ headword: "fox", senses: [{ vi: "cáo" }], forms: [] });
  });
});
