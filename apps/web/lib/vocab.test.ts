import { beforeEach, describe, expect, it } from "vitest";
import type { DictEntry } from "@readixy/content-schema";
import { db } from "./db";
import { lookupLocal } from "./dictionary";
import { Rating } from "./fsrs";
import { buildVocabIndex, dueCards, gradeCard, markFor, saveCard } from "./vocab";
import lemmatizer from "wink-lemmatizer";
import { setLemmatizer } from "./lemmatize";

setLemmatizer(lemmatizer); // môi trường node của vitest không có window → nạp tay

const hang: DictEntry = {
  headword: "hang",
  cefr: "A2",
  pos: ["verb"],
  ipa: { us: "/hæŋ/" },
  forms: ["hung"],
  senses: [{ pos: "verb", vi: "treo" }],
};

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe("dictionary local", () => {
  it("tra được qua dạng gốc và qua forms", async () => {
    await db.dictionary.bulkPut([hang, { ...hang, headword: "grape", forms: [], senses: [{ vi: "nho" }] }]);
    expect((await lookupLocal("Grapes"))?.headword).toBe("grape");
    expect((await lookupLocal("hung"))?.headword).toBe("hang");
    expect(await lookupLocal("zzz")).toBeNull();
  });
});

describe("vocab cards", () => {
  const now = new Date("2026-12-14T08:00:00Z");

  it("lưu thẻ, không tạo trùng theo lemma", async () => {
    const a = await saveCard({ entry: hang, word: "hung", contextSentence: "c1" }, now);
    const b = await saveCard({ entry: hang, word: "hanging", contextSentence: "c2" }, now);
    expect(b.id).toBe(a.id);
    expect(await db.cards.count()).toBe(1);
    expect((await db.cards.get(a.id))?.contextSentence).toBe("c2");
  });

  it("thẻ mới nằm trong hàng đợi; chấm điểm xong thì rời hàng đợi và có log", async () => {
    const card = await saveCard({ entry: hang, word: "hang" }, now);
    expect((await dueCards(now)).map((c) => c.id)).toEqual([card.id]);
    await gradeCard(card.id, Rating.Good, now);
    expect(await dueCards(now)).toEqual([]);
    expect(await db.reviewLogs.where("cardId").equals(card.id).count()).toBe(1);
  });

  it("Memory Highlight khớp cả dạng biến thể", async () => {
    const card = await saveCard({ entry: hang, word: "hang" }, now);
    const index = buildVocabIndex([card]);
    expect(markFor(index, "hung")?.status).toBe("learning");
    expect(markFor(index, "Hanging")?.gloss).toBe("treo");
    expect(markFor(index, "fox")).toBeUndefined();
  });
});
