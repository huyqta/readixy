import { describe, expect, it } from "vitest";
import { checkAlignment } from "./alignment";
import type { Chapter } from "./book";

const en = "Alice was beginning to get very tired of sitting by her sister on the bank.";
const vi = "Alice bắt đầu thấy chán ngắt khi cứ phải ngồi bên chị gái trên bờ sông.";
const ch = (paragraphs: Chapter["paragraphs"]): Chapter => ({ schema_version: 1, book_id: "11", index: 0, paragraphs });

describe("checkAlignment", () => {
  it("cặp đoạn bình thường → không cảnh báo", () => {
    const r = checkAlignment(ch([{ id: "p1", type: "text", en, vi }]));
    expect(r).toMatchObject({ pairs: 1, warnings: [], suspectRatio: 0, longestRun: 0 });
  });

  it("lệch 1 đoạn → chuỗi tỉ lệ bất thường liền nhau", () => {
    const long = en.repeat(4);
    const longVi = vi.repeat(4);
    // bản dịch bị dịch lên 1 vị trí: đoạn dài ghép với bản dịch ngắn và ngược lại
    const r = checkAlignment(
      ch([
        { id: "p1", type: "text", en: long, vi },
        { id: "p2", type: "text", en, vi: longVi },
        { id: "p3", type: "text", en: long, vi },
      ]),
    );
    expect(r.warnings.map((w) => w.kind)).toEqual(["ratio", "ratio", "ratio"]);
    expect(r.longestRun).toBe(3);
    expect(r.suspectRatio).toBe(1);
  });

  it("mỏ neo: tên giữ nguyên trong chương nhưng vắng mặt ở đúng đoạn → cảnh báo", () => {
    const r = checkAlignment(
      ch([
        { id: "p1", type: "text", en: "Dinah was her cat, and Alice loved her very much indeed, you know.", vi: "Chuyện đó vốn chẳng có gì quá đỗi khác thường, ai cũng biết cả." },
        { id: "p2", type: "text", en: "There was nothing so very remarkable in that, as everybody knows.", vi: "Dinah là con mèo nhà cô, và Alice thương nó vô cùng, bạn biết đấy." },
      ]),
    );
    expect(r.warnings.map((w) => [w.paragraphId, w.kind])).toEqual([["p1", "anchor"]]);
    expect(r.warnings[0].message).toContain("Dinah, Alice");
  });

  it("tên bị dịch (White Rabbit → Thỏ Trắng) không bị coi là mỏ neo", () => {
    const r = checkAlignment(ch([{ id: "p1", type: "text", en: "The White Rabbit ran close by her in a great hurry.", vi: "Thỏ Trắng chạy vụt qua sát bên cô, vội vã vô cùng." }]));
    expect(r.warnings).toEqual([]);
  });

  it("so khớp nguyên từ: 'The' không khớp 'Theo'; 'Alice’s' và 'Alice¹' tính như 'Alice'", () => {
    const r = checkAlignment(
      ch([
        { id: "p1", type: "text", en: "The Queen turned crimson with fury, and screamed at Alice’s face.", vi: "Nữ Hoàng giận đỏ mặt, thét vào mặt Alice¹." },
        { id: "p2", type: "text", en: "Alice followed the others along the riverbank quietly.", vi: "Alice đi theo những người khác dọc bờ sông. Theo lệ thường." },
        // chú thích trích nguyên văn không biến "The"/"Queen" thành mỏ neo
        { id: "p3", type: "note", vi: "[1] Nguyên văn: “The Queen of Hearts”." },
      ]),
    );
    expect(r.warnings).toEqual([]);
  });

  it("thiếu một phía; bỏ qua note/separator và đoạn quá ngắn", () => {
    const r = checkAlignment(
      ch([
        { id: "p1", type: "text", en },
        { id: "p2", type: "text", vi },
        { id: "p3", type: "note", vi: "[1] Chú thích." },
        { id: "p4", type: "separator" },
        { id: "p5", type: "text", en: "“Oh!”", vi: "“Ôi trời ơi, thật thế sao!”" },
      ]),
    );
    expect(r.warnings.map((w) => [w.paragraphId, w.kind])).toEqual([["p1", "missing-vi"], ["p2", "missing-en"]]);
  });
});

describe("checkAlignment: tên viết hoa toàn bộ", () => {
  it("OEDIPUS trong lời thoại khớp Oedipus trong bản dịch", () => {
    const r = checkAlignment({
      schema_version: 1,
      book_id: "b",
      index: 0,
      paragraphs: [
        { id: "p1", type: "text", en: "Enter the blind OEDIPUS led by his daughter, ANTIGONE.", vi: "Oedipus mù lòa bước vào, được con gái là Antigone dìu dắt." },
        { id: "p2", type: "text", en: "OEDIPUS.\nWith what intent, my daughter? Tell me plainly.", vi: "OEDIPUS.\nVới ý đồ gì, con gái? Hãy nói thẳng cho cha nghe." },
      ],
    });
    expect(r.warnings).toEqual([]);
  });
});

it("từ đầu dòng thơ (Then, May) không trùng với từ tiếng Việt then, may", () => {
  const r = checkAlignment({
    schema_version: 1,
    book_id: "b",
    index: 0,
    paragraphs: [
      { id: "p1", type: "poem", en: "Then spake the Angel,\nMay all be well,", vi: "Rồi Thiên Thần phán,\nmong mọi sự an lành," },
      { id: "p2", type: "poem", en: "And then they came,\nand may they stay.", vi: "rồi họ đến then cài\nmay sao họ ở lại." },
    ],
  });
  expect(r.warnings).toEqual([]);
});

it("“The” đầu đoạn không phải tên riêng dù bản Việt có trích tựa tiếng Anh “The Jumping Frog”", () => {
  const r = checkAlignment({
    schema_version: 1,
    book_id: "b",
    index: 0,
    paragraphs: [
      { id: "p1", type: "text", en: "He wrote the famous story about a frog.", vi: "Ông viết truyện nổi tiếng The Jumping Frog về một con ếch." },
      { id: "p2", type: "text", en: "The sun sank behind the hills.", vi: "Mặt trời lặn sau rặng đồi." },
      { id: "p3", type: "text", en: "The old woman spun at her wheel.", vi: "Bà lão ngồi quay xa kéo sợi." },
    ],
  });
  expect(r.warnings).toEqual([]);
});

it("xưng hô bị dịch (Madame → Công nương) không phải mỏ neo", () => {
  const r = checkAlignment({
    schema_version: 1,
    book_id: "b",
    index: 0,
    paragraphs: [
      { id: "p1", type: "heading", en: "Chapter X. Madame and De Guiche", vi: "Chương X. Công Nương Madame và De Guiche" },
      { id: "p2", type: "text", en: "“Yes, Madame,” he said, “and I think it very singular.”", vi: "“Thưa có, tâu Công nương,” chàng đáp, “và thần thấy chuyện ấy thật kỳ lạ.”" },
    ],
  });
  expect(r.warnings).toEqual([]);
});
