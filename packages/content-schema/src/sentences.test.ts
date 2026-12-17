import { describe, expect, it } from "vitest";
import { splitSentences } from "./sentences";

const pieces = (t: string) => splitSentences(t).map(([s, e]) => t.slice(s, e));

describe("splitSentences", () => {
  it("tách câu thường và giữ dấu nháy đóng", () => {
    expect(pieces("He ran. “Stop!” she cried. Done")).toEqual(["He ran.", "“Stop!”", "she cried.", "Done"]);
  });
  it("không tách sau Mr. / Mrs.", () => {
    expect(pieces("Mr. Bennet replied. Mrs. Long came.")).toEqual(["Mr. Bennet replied.", "Mrs. Long came."]);
  });
  it("chuỗi rỗng → không có câu", () => {
    expect(splitSentences("   ")).toEqual([]);
  });
});
