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

function setup() {
  const r2 = fakeR2({ [`${index.epubKey}.index.json`]: JSON.stringify(index), [index.epubKey]: zip.bytes });
  const catalog = fakeD1({ books: [bookRow] }, (sql, args, rows) => (sql.includes("WHERE b.id") ? rows.filter((r) => r.id === args[0]) : rows));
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
      coverUrl: "/api/covers/11/cover.jpg",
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
