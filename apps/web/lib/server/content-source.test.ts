import { describe, expect, it } from "vitest";
import { createSampleSource } from "./content-source";

describe("sample source", () => {
  const src = createSampleSource();

  it("lọc catalog theo level và từ khóa (cả tên tiếng Việt)", async () => {
    expect((await src.listCatalog({})).length).toBe(3);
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

