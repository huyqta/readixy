import { describe, expect, it } from "vitest";
import { alignBlocks, tocIndices, type AlignBlock } from "./block-align.ts";
import { stripGutenbergBoilerplate } from "./gutenberg.ts";

const t = (text: string, type = "text"): AlignBlock => ({ type, text });
const kinds = (en: AlignBlock[], vi: AlignBlock[]) => alignBlocks(en, vi).beads.map((b) => `${b.kind}:${b.en.join(",")}>${b.vi.join(",")}`);

const EN = [
  t("CHAPTER I.", "heading"),
  t("Call me Ishmael. Some years ago, never mind how long precisely, I thought I would sail about a little."),
  t("There now is your insular city of the Manhattoes, belted round by wharves as Indian isles by coral reefs."),
  t("Circumambulate the city of a dreamy Sabbath afternoon and go from Corlears Hook to Coenties Slip."),
];
const VI = [
  t("CHƯƠNG I.", "heading"),
  t("Hãy gọi tôi là Ishmael. Ít năm trước đây, chẳng cần bận tâm chính xác là bao lâu, tôi nghĩ mình sẽ đi biển một chút."),
  t("Kìa là thành phố hải đảo của người Manhattoes các bạn, được bao bọc quanh bởi những bến tàu như đảo san hô."),
  t("Hãy dạo quanh thành phố vào một buổi chiều Chủ nhật mơ màng, đi từ Corlears Hook tới Coenties Slip."),
];

describe("alignBlocks", () => {
  it("ghép 1-1 khi cấu trúc giữ nguyên", () => {
    expect(kinds(EN, VI)).toEqual(["1-1:0>0", "1-1:1>1", "1-1:2>2", "1-1:3>3"]);
  });

  it("đoạn bị người dịch tách đôi → 1-2, các đoạn sau không bị lệch", () => {
    const vi = [VI[0], t("Hãy gọi tôi là Ishmael."), t("Ít năm trước đây, chẳng cần bận tâm chính xác là bao lâu, tôi nghĩ mình sẽ đi biển một chút."), VI[2], VI[3]];
    expect(kinds(EN, vi)).toEqual(["1-1:0>0", "1-2:1>1,2", "1-1:2>3", "1-1:3>4"]);
  });

  it("chuỗi câu thoại ngắn bị gộp thành một đoạn → k-1", () => {
    const en = [EN[1], t("“Where away?”"), t("“Three points off the lee bow, sir.”"), t("“Steady, sir.”"), EN[2]];
    const vi = [VI[1], t("“Ở đâu?” “Ba rhumb mạn dưới gió, thưa ngài.” “Giữ vững, thưa ngài.”"), VI[2]];
    expect(kinds(en, vi)).toEqual(["1-1:0>0", "3-1:1,2,3>1", "1-1:4>2"]);
  });

  it("lời giới thiệu chỉ có ở bản dịch → 0-1, không kéo lệch phần sau", () => {
    const vi = [t("Lời người dịch: bản dịch này dựa trên ấn bản năm 1851 của Harper & Brothers, có đối chiếu bản Anh."), ...VI];
    const r = alignBlocks(EN, vi);
    expect(r.beads[0].kind).toBe("0-1");
    expect(r.beads.slice(1).every((b) => b.kind === "1-1")).toBe(true);
    expect(r.stats.enCoverage).toBe(1);
  });
});

describe("tocIndices", () => {
  it("bỏ mục lục dạng đoạn nhưng giữ tiêu đề chương thật ngay sau nó", () => {
    const blocks = [
      ...["Chương 1. Một", "Chương 2. Hai", "Chương 3. Ba", "Chương 4. Bốn", "Chương 5. Năm"].map((s) => ({ ...t(s), doc: 1 })),
      { ...t("Chương 1. Một", "heading"), doc: 2 },
      { ...t("Đoạn văn dài ".repeat(30)), doc: 2 },
    ];
    expect([...tocIndices(blocks)]).toEqual([0, 1, 2, 3, 4]);
  });
});

describe("stripGutenbergBoilerplate", () => {
  it("bỏ header và footer giấy phép của ebookmaker", () => {
    const html = `<body><div id="pg-header"><h2>The Project Gutenberg eBook of X</h2><p>Title: X</p>
<div id="pg-start-separator"><span>*** START OF THE PROJECT GUTENBERG EBOOK X ***</span></div></div>
<h2>CHAPTER I.</h2><p>Text.</p>
<div id="pg-end-separator"><span>*** END ***</span></div><div id="pg-footer"><p>License</p></div></body>`;
    const out = stripGutenbergBoilerplate(html);
    expect(out).toContain("<h2>CHAPTER I.</h2><p>Text.</p>");
    expect(out).not.toMatch(/Project Gutenberg eBook|Title: X|License|START OF/);
  });
});
