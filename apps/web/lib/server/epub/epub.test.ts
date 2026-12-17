import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildZip } from "./__fixtures__/zip";
import { epubIndexSchema, indexToManifest, spineChapters } from "./book-index";
import { xhtmlToParagraphs } from "./xhtml";
import { readZipEntry, type RangeReader } from "./zip-range";

const fx = (f: string) => readFileSync(join(import.meta.dirname, "__fixtures__", f), "utf8");
const chapterXhtml = fx("pg11_ch_002.xhtml");
const index = epubIndexSchema.parse(JSON.parse(fx("pg11.index.json")));

const readerFor = (bytes: Uint8Array): RangeReader => async (o, l) => bytes.subarray(o, o + l);

describe("readZipEntry", () => {
  it("đọc đúng file deflate và stored chỉ bằng range", async () => {
    const { bytes, entries } = buildZip({ mimetype: "application/epub+zip", "OEBPS/ch.xhtml": chapterXhtml }, { store: ["mimetype"] });
    const dec = new TextDecoder();
    expect(dec.decode(await readZipEntry(readerFor(bytes), entries["OEBPS/ch.xhtml"]))).toBe(chapterXhtml);
    expect(dec.decode(await readZipEntry(readerFor(bytes), entries.mimetype))).toBe("application/epub+zip");
  });

  it("tự đọc lại khi extra field lớn hơn phần dự phòng", async () => {
    const { bytes, entries } = buildZip({ "a.xhtml": "<p>hi</p>" }, { extra: 2000 });
    const reads: number[] = [];
    const read: RangeReader = async (o, l) => (reads.push(l), bytes.subarray(o, o + l));
    expect(new TextDecoder().decode(await readZipEntry(read, entries["a.xhtml"]))).toBe("<p>hi</p>");
    expect(reads.length).toBe(2);
  });

  it("báo lỗi rõ ràng khi offset trong index lệch với file", async () => {
    const { bytes, entries } = buildZip({ "a.xhtml": "<p>hi</p>" });
    await expect(readZipEntry(readerFor(bytes), { ...entries["a.xhtml"], localHeaderOffset: 3 })).rejects.toThrow(/chữ ký/);
  });
});

describe("xhtmlToParagraphs (chương 1 Alice, bản dịch)", () => {
  const paras = xhtmlToParagraphs(chapterXhtml, { lang: "vi", idPrefix: "s2", dropLeadingHeading: "Chương 1: Xuống hang Thỏ" });

  it("bỏ tiêu đề trùng tên chương, giữ đoạn văn theo thứ tự với id ổn định", () => {
    expect(paras[0]).toMatchObject({ id: "s2p1", type: "text" });
    expect(paras[0].vi).toMatch(/^Alice bắt đầu cảm thấy chán ngắt/);
    expect(paras[0].en).toBeUndefined();
    expect(paras[0].sentences?.vi?.length).toBeGreaterThan(0);
  });

  it("chú thích trong <sup> thành chữ số nhỏ, entity được giải mã", () => {
    const p = paras.find((x) => x.vi?.includes("Xứ Kẻ Đối Nghịch"))!;
    expect(p.vi).toContain("Xứ Kẻ Đối Nghịch¹");
  });

  it("asterism → separator; cả phần chú thích (kể cả tiêu đề) → note", () => {
    expect(paras.filter((p) => p.type === "separator")).toHaveLength(1);
    const notes = paras.filter((p) => p.type === "note");
    expect(notes).toHaveLength(4);
    expect(notes[0].vi).toBe("Chú thích");
    expect(notes[1].vi).toMatch(/^\[1\] Nguyên văn là “The Antipathies”/);
    expect(paras.some((p) => p.type === "heading" && p.vi === "Chú thích")).toBe(false);
  });
});

describe("index → manifest", () => {
  it("bỏ trang bìa, lấy tên chương từ mục lục, đánh dấu sách chỉ có tiếng Việt", () => {
    const chapters = spineChapters(index);
    expect(chapters[0]).toMatchObject({ href: "OEBPS/ch_001.xhtml", spineIndex: 1 });
    expect(chapters[1].title).toBe("Chương 1: Xuống hang Thỏ");
    const m = indexToManifest(index, { gutenbergId: 11, titleEn: "Alice's Adventures in Wonderland" });
    expect(m).toMatchObject({ book_id: "11", languages: ["vi"], title: { vi: "Alice ở Xứ sở Thần tiên" }, author: "Lewis Carroll" });
    expect(m.chapters).toHaveLength(13);
    expect(m.chapters[1]).toMatchObject({ index: 1, id: "s2", path: "OEBPS/ch_002.xhtml", title: { vi: "Chương 1: Xuống hang Thỏ" } });
  });
});

describe("xhtmlToParagraphs: khoảng trắng", () => {
  it("xuống dòng trong mã nguồn → dấu cách; <br> và <pre> giữ ngắt dòng", () => {
    const html = `<p>\nAlice was beginning to get very tired of sitting by her sister on the bank, and\nof having nothing to do.\n</p>
<p class="poem">\n“How doth the little crocodile<br/>\n    Improve his shining tail,\n</p>
<pre>\n     Hearthrug,\n       near the Fender,\n</pre>`;
    const [p, poem, pre] = xhtmlToParagraphs(html, { lang: "en", idPrefix: "s1" });
    expect(p.en).toBe("Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do.");
    expect(poem).toMatchObject({ type: "poem", en: "“How doth the little crocodile\nImprove his shining tail," });
    expect(pre.en).toBe("Hearthrug,\nnear the Fender,");
  });
});

it("giữ đúng một dòng trống giữa hai khổ thơ", () => {
  const [poem] = xhtmlToParagraphs(`<p class="poem">A<br/>B<br/>\n<br/>\n<br/>C</p>`, { lang: "en", idPrefix: "s1" });
  expect(poem.en).toBe("A\nB\n\nC");
});

it("thơ dạng <div class=poetry> của Gutenberg → một khối poem (trước đây bị bỏ mất)", () => {
  const html = `<p>Before.</p>
<div class="center-container mt2">
  <div class="poetry">
    <div class="stanza">
      <div class="i0">“To fifty chosen sylphs of special note,</div>
      <div class="i1">We trust the important charge, the petticoat.</div>
    </div>
    <div class="stanza">
      <div class="i0">Oft have we known that seven-fold fence to fail,</div>
    </div>
  </div>
</div>
<p>After.</p>`;
  const out = xhtmlToParagraphs(html, { lang: "en", idPrefix: "s1" });
  expect(out.map((p) => p.type)).toEqual(["text", "poem", "text"]);
  expect(out[1].en).toBe("“To fifty chosen sylphs of special note,\nWe trust the important charge, the petticoat.\n\nOft have we known that seven-fold fence to fail,");
});

it("chữ nằm thẳng trong <div> (kịch thơ Gutenberg dạng pgmonospaced) → khối ẩn, không mất chữ", () => {
  const html = `<body><p>(Enter Rosaura.)</p>
<div class="pgmonospaced">     ROSAURA.
<br/>     There, four-footed <i>Fury</i>, blast
<br/>     Engender'd brute
<br/>
</div>
<div><span>Lone</span> line <div>inner</div> tail</div>
<table><tr><td>Cell</td></tr></table></body>`;
  const out = xhtmlToParagraphs(html, { lang: "en", idPrefix: "s1" });
  expect(out.map((p) => p.en)).toEqual([
    "(Enter Rosaura.)",
    "ROSAURA.\nThere, four-footed Fury, blast\nEngender'd brute",
    "Lone line",
    "inner",
    "tail",
  ]); // chữ trong <td> (mục lục dạng bảng) vẫn bỏ như trước
});
