import type { DictEntry } from "@readixy/content-schema";
import { db, type VocabCard } from "./db";
import { newSchedule, review, statusOf, type Grade, type VocabStatus } from "./fsrs";
import { lemmaCandidates } from "./lemmatize";

export interface SaveCardInput {
  entry: DictEntry;
  word: string;
  contextSentence?: string;
  bookId?: string;
  chapterIndex?: number;
  paragraphId?: string;
}

/** Lưu thẻ mới; nếu từ đã có thì giữ lịch ôn tập, chỉ cập nhật ngữ cảnh mới nhất. */
export async function saveCard(input: SaveCardInput, now = new Date()): Promise<VocabCard> {
  const { entry } = input;
  const existing = await db.cards.where("lemma").equals(entry.headword).first();
  if (existing) {
    const patch = { contextSentence: input.contextSentence ?? existing.contextSentence, updatedAt: now.getTime() };
    await db.cards.update(existing.id, patch);
    return { ...existing, ...patch };
  }
  const card: VocabCard = {
    id: crypto.randomUUID(),
    lemma: entry.headword,
    word: input.word,
    forms: entry.forms,
    ipa: entry.ipa.us ?? entry.ipa.uk,
    pos: entry.senses[0]?.pos ?? entry.pos[0],
    cefr: entry.cefr,
    meaningVi: entry.senses.map((s) => s.vi).join("; "),
    contextSentence: input.contextSentence,
    bookId: input.bookId,
    chapterIndex: input.chapterIndex,
    paragraphId: input.paragraphId,
    fsrs: newSchedule(now),
    createdAt: now.getTime(),
    updatedAt: now.getTime(),
  };
  await db.cards.add(card);
  return card;
}

export async function deleteCard(id: string): Promise<void> {
  await db.transaction("rw", db.cards, db.reviewLogs, async () => {
    await db.cards.delete(id);
    await db.reviewLogs.where("cardId").equals(id).delete();
  });
}

export async function gradeCard(id: string, grade: Grade, now = new Date()): Promise<VocabCard> {
  return db.transaction("rw", db.cards, db.reviewLogs, async () => {
    const card = await db.cards.get(id);
    if (!card) throw new Error(`Không tìm thấy thẻ ${id}`);
    const next = review(card.fsrs, grade, now);
    const updated = { ...card, fsrs: next.card, updatedAt: now.getTime() };
    await db.cards.put(updated);
    await db.reviewLogs.add({ ...next.log, cardId: id });
    return updated;
  });
}

export function dueCards(now = new Date()): Promise<VocabCard[]> {
  return db.cards.where("fsrs.due").belowOrEqual(now).sortBy("fsrs.due");
}

export interface VocabMark {
  status: VocabStatus;
  gloss: string;
  cardId: string;
}

/** Bảng tra nhanh dạng từ → trạng thái, dùng khi render Memory Highlight. */
export function buildVocabIndex(cards: VocabCard[]): Map<string, VocabMark> {
  const index = new Map<string, VocabMark>();
  for (const c of cards) {
    const mark = { status: statusOf(c.fsrs), gloss: c.meaningVi, cardId: c.id };
    for (const f of [c.lemma, c.word.toLowerCase(), ...c.forms]) index.set(f, mark);
  }
  return index;
}

export function markFor(index: Map<string, VocabMark>, word: string): VocabMark | undefined {
  if (index.size === 0) return undefined;
  for (const cand of lemmaCandidates(word)) {
    const hit = index.get(cand);
    if (hit) return hit;
  }
  return undefined;
}
