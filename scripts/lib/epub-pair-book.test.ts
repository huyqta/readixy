import { describe, expect, it } from "vitest";
import type { Paragraph } from "../../packages/content-schema/src/index.ts";
import type { EpubContent } from "./epub-file.ts";
import { pairBook } from "./epub-pair-book.ts";
import { isProductionCredit, isSourceFootnote } from "./gutenberg.ts";

const book = (lang: "en" | "vi", docs: { type?: Paragraph["type"]; text: string }[][], language: string = lang): EpubContent => ({
  title: "T",
  language,
  docs: docs.map((ps, d) => ({
    href: `d${d}.xhtml`,
    paras: ps.map((p, i) => ({ id: `x${d}p${i}`, type: p.type ?? "text", [lang]: p.text }) as Paragraph),
  })),
});

const prose = (n: number, lang: "en" | "vi") =>
  Array.from({ length: n }, (_, i) =>
    lang === "en"
      ? { text: `Paragraph ${i + 1}: Holmes walked down Baker Street in the rain and thought about the case for a long while.` }
      : { text: `Đoạn ${i + 1}: Holmes đi bộ xuống phố Baker dưới mưa và suy nghĩ rất lâu về vụ án ấy, chẳng nói một lời.` },
  );

describe("pairBook", () => {
  it("bản gốc không phải tiếng Anh (sách dịch từ tiếng Pháp) → fail, nêu rõ lý do", () => {
    const r = pairBook({ bookId: "1", en: book("en", [prose(3, "en")], "fr"), vi: book("vi", [prose(3, "vi")]) });
    expect(r.verdict).toBe("fail");
    expect(r.reasons[0]).toContain("fr");
  });

  it("dòng ghi công số hoá của Gutenberg không thành đoạn EN mồ côi", () => {
    const en = book("en", [[{ text: "Transcribed from the 1896 J. M. Dent edition by David Price, email ccx074@example.org" }, ...prose(20, "en")]]);
    const r = pairBook({ bookId: "1", en, vi: book("vi", [prose(20, "vi")]) });
    expect(r.verdict).toBe("ok");
    expect(r.stats.beads["1-0"]).toBe(0);
  });

  it("chế độ thơ: cả khúc thơ EN trong một khối ↔ bản dịch chia khổ → căn theo dòng, gom lại theo khổ VI", () => {
    const enLines = Array.from({ length: 40 }, (_, i) => `Line ${i + 1} sings of Eden and the fall`);
    const viLines = Array.from({ length: 40 }, (_, i) => `Dòng ${i + 1} hát về Eden và sự sa ngã`);
    const en = book("en", [[{ type: "heading", text: "BOOK I" }, { text: enLines.join("\n") }]]);
    const vi = book("vi", [[{ type: "heading", text: "Quyển I" }, { type: "poem", text: viLines.slice(0, 25).join("\n") }, { type: "poem", text: viLines.slice(25).join("\n") }]]);
    const r = pairBook({ bookId: "1", en, vi });
    expect(r.verdict).toBe("ok");
    const ps = r.chapters![0].paragraphs.filter((p) => p.type !== "heading");
    expect(ps).toHaveLength(2);
    expect(ps[0].en!.split("\n")).toHaveLength(25);
    expect(ps[1].en!.startsWith("Line 26 ")).toBe(true);
    expect(ps[1].vi!.startsWith("Dòng 26 ")).toBe(true);
  });
});

describe("nhận diện dòng Gutenberg", () => {
  it("ghi công số hoá và chú thích chèn trong thân sách", () => {
    expect(isProductionCredit("Produced by David Widger")).toBe(true);
    expect(isProductionCredit("E-text prepared by Juliet Sutherland")).toBe(true);
    expect(isProductionCredit("Transcribed from the 1896 J. M. Dent edition by David Price, email ccx074@example.org")).toBe(true);
    expect(isProductionCredit("Produced in the hills, the wine was sold by the barrel.")).toBe(false);
    expect(isProductionCredit("He transcribed the letter.")).toBe(false);
    expect(isSourceFootnote("9 (return)\n[ Plato in Phædone.]")).toBe(true);
    expect(isSourceFootnote("[1] Santerre is the general of the French Revolution.")).toBe(true);
    expect(isSourceFootnote("* The privileged Provinces, Alava, Biscay.")).toBe(true);
    expect(isSourceFootnote("1851 was a good year.")).toBe(false);
  });
});
