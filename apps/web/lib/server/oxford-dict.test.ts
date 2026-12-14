import { describe, expect, it } from "vitest";
import { extractDefinitions, groupRows, rowsToEntry, stripMwMarkup } from "./oxford-dict";

describe("extractDefinitions", () => {
  it("mảng chuỗi", () => expect(extractDefinitions('["to go up", "to rise"]')).toEqual(["to go up", "to rise"]));
  it("mảng object {definition, examples}", () => {
    const j = JSON.stringify([{ definition: "a wild animal", examples: ["The fox ran."] }, { definition: "a clever person" }]);
    expect(extractDefinitions(j)).toEqual(["a wild animal", "a clever person"]);
  });
  it("dạng Merriam-Webster (shortdef + markup)", () => {
    const j = JSON.stringify([{ meta: { id: "fox" }, shortdef: ["{bc}a small {it}wild{/it} animal"] }]);
    expect(extractDefinitions(j)).toEqual(["a small wild animal"]);
  });
  it("không bị lẫn chuỗi ngoài khóa định nghĩa; giới hạn số lượng", () => {
    const j = JSON.stringify({ senses: [{ id: "x1", def: "one" }, { def: "two" }, { def: "three" }, { def: "four" }] });
    expect(extractDefinitions(j)).toEqual(["one", "two", "three"]);
  });
  it("null / JSON hỏng", () => {
    expect(extractDefinitions(null)).toEqual([]);
    expect(extractDefinitions("plain text def")).toEqual(["plain text def"]);
  });
  it("stripMwMarkup giữ chữ trong {sx|…}", () => expect(stripMwMarkup("{bc}see {sx|run||}")).toBe("see run"));
});

describe("rowsToEntry", () => {
  it("gộp nhiều từ loại, lấy cấp CEFR thấp nhất, rơi về MW khi Oxford trống", () => {
    const e = rowsToEntry([
      { word: "Run", pos: "verb", level: "a1", ipa: "/rʌn/", definition_json: '["to move fast on foot"]' },
      { word: "run", pos: "noun", level: "B1", definition_json: null, mw_learner_definition_json: '[{"shortdef":["an act of running"]}]' },
    ])!;
    expect(e).toMatchObject({ headword: "run", cefr: "A1", pos: ["verb", "noun"], ipa: { uk: "/rʌn/" } });
    expect(e.senses.map((s) => [s.pos, s.en])).toEqual([["verb", "to move fast on foot"], ["noun", "an act of running"]]);
  });
  it("không có định nghĩa nào → null", () => expect(rowsToEntry([{ word: "x" }])).toBeNull());
  it("groupRows gom theo từ", () => {
    const rows = [{ word: "a", definition_json: '["1"]' }, { word: "b", definition_json: '["2"]' }, { word: "A", definition_json: '["3"]' }];
    expect(groupRows(rows).map((e) => [e.headword, e.senses.length])).toEqual([["a", 2], ["b", 1]]);
  });
});
