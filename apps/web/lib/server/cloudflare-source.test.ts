import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildZip, fakeR2 } from "./epub/__fixtures__/zip";
import { createCloudflareSource, mapCatalogRow, type CloudflareBindings } from "./cloudflare-source";

const fx = (f: string) => readFileSync(join(import.meta.dirname, "epub", "__fixtures__", f), "utf8");

/** D1 giả: trả kết quả theo bảng xuất hiện trong câu SQL, ghi lại tham số bind. */
function fakeD1(tables: Record<string, Record<string, unknown>[]>, filter?: (sql: string, args: unknown[], rows: Record<string, unknown>[]) => Record<string, unknown>[]) {
  const calls: { sql: string; args: unknown[] }[] = [];
  const db = {
    calls,
    prepare(sql: string) {
      let args: unknown[] = [];
      const table = Object.keys(tables).find((t) => new RegExp(`FROM ${t}\\b`).test(sql))!;
      const rows = () => (filter ? filter(sql, args, tables[table]) : tables[table]);
      const stmt = {
        bind(...a: unknown[]) {
          args = a;
          return stmt;
        },
        async all() {
          calls.push({ sql, args });
          return { results: rows() };
        },
        async first() {
          calls.push({ sql, args });
          return rows()[0] ?? null;
        },
      };
      return stmt;
    },
  };
  return db;
}

// Dựng EPUB giả có cùng cấu trúc với sách 11, rồi sinh index theo đúng định dạng pipeline.
const index = JSON.parse(fx("pg11.index.json"));
const files: Record<string, string> = { mimetype: "application/epub+zip" };
for (const href of index.spine) files[href] = href === "OEBPS/ch_002.xhtml" ? fx("pg11_ch_002.xhtml") : `<html><body><p>${href}</p></body></html>`;
const zip = buildZip(files, { store: ["mimetype"] });
index.entries = zip.entries;

const bookRow = {
  id: "11", title: "Alice ở Xứ sở Thần tiên", author: "Lewis Carroll", language: "vi", has_vi: 1,
  gutenberg_en_id: "11", chapter_count: 13, cover_key: "11/cover.jpg", epub_key: index.epubKey,
  alternate_title: "Alice's Adventures in Wonderland", reading_level: null, summary: "Tóm tắt", translator: "Learnixy",
};

const biManifest = {
  schema_version: 1,
  book_id: "11",
  title: { en: "Alice's Adventures in Wonderland", vi: "Alice ở Xứ sở Thần tiên" },
  languages: ["en", "vi"],
  chapters: [{ index: 0, id: "s2", title: { en: "Down the Rabbit-Hole", vi: "Xuống hang Thỏ" }, path: "chapters/0.json" }],
};
const biChapter = {
  schema_version: 1,
  book_id: "11",
  index: 0,
  paragraphs: [
    { id: "s2p1", en: "Alice was beginning to get very tired. She had nothing to do.", vi: "Alice bắt đầu thấy chán. Cô chẳng có việc gì làm." },
    { id: "s2p2", type: "note", vi: "[1] Chú thích của người dịch." },
  ],
};

function setup(extraBooks: Record<string, unknown>[] = [], extraR2: Record<string, string> = {}) {
  const r2 = fakeR2({ [`${index.epubKey}.index.json`]: JSON.stringify(index), [index.epubKey]: zip.bytes, ...extraR2 });
  const catalog = fakeD1({ books: [bookRow, ...extraBooks] }, (sql, args, rows) => (sql.includes("WHERE b.id") ? rows.filter((r) => r.id === args[0]) : rows));
  const dict = fakeD1({
    vocabulary_oxford: [
      { word: "rabbit", pos: "noun", level: "A2", ipa: "/ˈræbɪt/", definition_json: '[{"definition":"a small animal with long ears"}]' },
    ],
  });
  const env = { BOOKS: r2, CATALOG_DB: catalog, DICT_DB: dict } as unknown as CloudflareBindings;
  return { src: createCloudflareSource(env), r2, catalog, dict };
}

describe("cloudflare source", () => {
  it("catalog: map hàng D1 và truyền tham số tìm kiếm", async () => {
    const { src, catalog } = setup();
    const [b] = await src.listCatalog({ q: "Alice", limit: 20 });
    expect(b).toMatchObject({
      bookId: "11",
      title: { vi: "Alice ở Xứ sở Thần tiên", en: "Alice's Adventures in Wonderland" },
      coverUrl: "/api/covers/11",
      hasEnglish: false,
      hasTranslation: true,
    });
    expect(catalog.calls[0].args).toEqual(["%Alice%", null, 20, 0]);
  });

  it("manifest từ D1 + index trên R2", async () => {
    const m = (await setup().src.getManifest("11"))!;
    expect(m).toMatchObject({ book_id: "11", gutenberg_id: 11, languages: ["vi"], summary: "Tóm tắt" });
    expect(m.chapters[1].title.vi).toBe("Chương 1: Xuống hang Thỏ");
    expect(await setup().src.getManifest("nope")).toBeNull();
  });

  it("đọc chương bằng range request, không tải cả EPUB, cache index", async () => {
    const { src, r2 } = setup();
    const ch = (await src.getChapter("11", 1))!;
    expect(ch.paragraphs[0].vi).toMatch(/^Alice bắt đầu/);
    await src.getChapter("11", 2);
    const epubReads = r2.calls.filter((c) => c.key === index.epubKey);
    expect(epubReads.every((c) => c.range && c.range.length < zip.bytes.length)).toBe(true);
    expect(r2.calls.filter((c) => c.key.endsWith(".index.json"))).toHaveLength(1);
    expect(await src.getChapter("11", 99)).toBeNull();
  });

  it("từ điển: lookup chuẩn hóa chữ thường, bundle gom theo từ", async () => {
    const { src, dict } = setup();
    expect((await src.lookupWord("Rabbit"))?.senses[0].en).toBe("a small animal with long ears");
    expect(dict.calls[0].args).toEqual(["rabbit"]);
    expect((await src.getDictionaryBundle()).entries).toHaveLength(1);
  });

  it("mapCatalogRow: reading_level không phải CEFR thì bỏ qua", () => {
    expect(mapCatalogRow({ ...bookRow, reading_level: "Reading ease score: 98" }).cefrLevel).toBeUndefined();
    expect(mapCatalogRow({ ...bookRow, reading_level: "b1" }).cefrLevel).toBe("B1");
  });
});

describe("A1: JSON song ngữ trên R2", () => {
  const biRow = { ...bookRow, bilingual_key: "bilingual/11/" };
  const files = {
    "bilingual/11/manifest.json": JSON.stringify(biManifest),
    "bilingual/11/chapters/0.json": JSON.stringify(biChapter),
  };
  const setupBi = (r2Files: Record<string, string> = files, row: Record<string, unknown> = biRow) => {
    const s = setup([], r2Files);
    // thay hàng sách 11 bằng bản có bilingual_key
    const env = {
      BOOKS: s.r2,
      CATALOG_DB: fakeD1({ books: [row] }, (sql, args, rows) => (sql.includes("WHERE b.id") ? rows.filter((r) => r.id === args[0]) : rows)),
      DICT_DB: s.dict,
    } as unknown as CloudflareBindings;
    return { src: createCloudflareSource(env), r2: s.r2 };
  };

  it("catalog đánh dấu hasEnglish khi có bilingual_key", () => {
    expect(mapCatalogRow(biRow).hasEnglish).toBe(true);
    expect(mapCatalogRow(bookRow).hasEnglish).toBe(false);
  });

  it("ưu tiên manifest + chương song ngữ, tự điền offset câu, không đụng tới EPUB", async () => {
    const { src, r2 } = setupBi();
    const m = (await src.getManifest("11"))!;
    expect(m.languages).toEqual(["en", "vi"]);
    expect(m.summary).toBe("Tóm tắt"); // bổ sung từ D1
    const ch = (await src.getChapter("11", 0))!;
    expect(ch.paragraphs[0].sentences?.en).toEqual([[0, 38], [39, 61]]);
    expect(ch.paragraphs[0].sentences?.vi?.length).toBe(2);
    expect(ch.paragraphs[1].type).toBe("note");
    expect(ch.paragraphs[1].en).toBeUndefined();
    expect(r2.calls.some((c) => c.key === index.epubKey)).toBe(false);
  });

  it("D1 có bilingual_key nhưng file chưa lên R2 → quay về EPUB", async () => {
    const { src } = setupBi({});
    const m = (await src.getManifest("11"))!;
    expect(m.languages).toEqual(["vi"]);
    expect((await src.getChapter("11", 1))?.paragraphs[0].vi).toMatch(/^Alice bắt đầu/);
  });

  it("books.id khác số Gutenberg: khớp qua gutenberg_en_id, trả về theo books.id", async () => {
    const { src } = setupBi(files, { ...biRow, id: "b-0011", gutenberg_en_id: 11 });
    expect((await src.getManifest("b-0011"))?.book_id).toBe("b-0011");
    expect((await src.getChapter("b-0011", 0))?.book_id).toBe("b-0011");
  });

  it("book_id trong manifest lệch D1 → báo lỗi rõ ràng", async () => {
    const { src } = setupBi({ ...files, "bilingual/11/manifest.json": JSON.stringify({ ...biManifest, book_id: "12" }) });
    await expect(src.getManifest("11")).rejects.toThrow(/book_id=12/);
  });
});
