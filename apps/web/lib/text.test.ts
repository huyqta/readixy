import { describe, expect, it } from "vitest";
import { sentenceAt, tokenize } from "./text";
import lemmatizer from "wink-lemmatizer";
import { lemmaCandidates, normalizeWord, setLemmatizer } from "./lemmatize";

setLemmatizer(lemmatizer); // môi trường node của vitest không có window → nạp tay

describe("tokenize", () => {
  it("ghép lại đúng văn bản gốc và nhận ra từ có nháy/gạch nối", () => {
    const text = "“Don't,” said the well-known fox's friend.";
    const tokens = tokenize(text);
    expect(tokens.map((t) => t.text).join("")).toBe(text);
    expect(tokens.filter((t) => t.isWord).map((t) => t.text)).toEqual([
      "Don't", "said", "the", "well-known", "fox's", "friend",
    ]);
    const fox = tokens.find((t) => t.text === "fox's")!;
    expect(text.slice(fox.start, fox.start + 5)).toBe("fox's");
  });
});

describe("sentenceAt", () => {
  const text = "One two. Three four.";
  it("trả câu chứa offset", () => expect(sentenceAt(text, [[0, 8], [9, 20]], 12)).toBe("Three four."));
  it("không có span → cả đoạn", () => expect(sentenceAt(text, undefined, 3)).toBe(text));
});

describe("lemmatize", () => {
  it("chuẩn hóa sở hữu cách và hoa/thường", () => {
    expect(normalizeWord("Fox’s")).toBe("fox");
    expect(normalizeWord("'Tis'")).toBe("tis");
  });
  it("trả dạng gốc của động từ bất quy tắc và danh từ số nhiều", () => {
    expect(lemmaCandidates("hung")).toContain("hang");
    expect(lemmaCandidates("Grapes")).toContain("grape");
    expect(lemmaCandidates("feet")).toContain("foot");
    expect(lemmaCandidates("fox")[0]).toBe("fox");
  });
});
