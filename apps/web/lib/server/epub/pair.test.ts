import { describe, expect, it } from "vitest";
import { pairChapter } from "./pair";

const enHtml = `<div class="chapter"><h2>CHAPTER I.<br/>Down the Rabbit-Hole</h2>
<p>Alice was beginning to get very tired.</p>
<p class="asterism">*  *  *</p>
<p class="poem">Twinkle, twinkle, little bat!<br/>How I wonder what you’re at!</p></div>`;
const viHtml = `<p>Alice bắt đầu thấy chán ngắt.<sup><a href="#fn-1">1</a></sup></p>
<p class="asterism">*  *  *</p>
<p class="poem">Lấp la lấp lánh dơi con!<br/>Tự hỏi bạn đang làm gì!</p>`;

describe("pairChapter", () => {
  it("bỏ tiêu đề chương bản gốc, ghép theo thứ tự khối, thêm chú thích", () => {
    const r = pairChapter({ enHtml, viHtml, idPrefix: "s2", footnotes: [{ label: "1", text: "Chú thích một." }] });
    if (!r.ok) throw new Error(r.error);
    expect(r.paragraphs.map((p) => [p.id, p.type])).toEqual([
      ["s2p1", "text"],
      ["s2p2", "separator"],
      ["s2p3", "poem"],
      ["s2p4", "note"],
      ["s2p5", "note"],
    ]);
    expect(r.paragraphs[0]).toMatchObject({ en: "Alice was beginning to get very tired.", vi: "Alice bắt đầu thấy chán ngắt.¹" });
    expect(r.paragraphs[2].en).toBe("Twinkle, twinkle, little bat!\nHow I wonder what you’re at!");
    expect(r.paragraphs[4].vi).toBe("[1] Chú thích một.");
    expect(r.notes).toEqual([]);
  });

  it("số khối lệch → báo lỗi, không đoán", () => {
    const r = pairChapter({ enHtml, viHtml: "<p>Chỉ một đoạn.</p>", idPrefix: "s2" });
    expect(r).toMatchObject({ ok: false, enCount: 3, viCount: 1 });
  });
});
