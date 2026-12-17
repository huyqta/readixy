import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext, getCurrentUser } from "@/lib/server/auth";
import type { ProgressRow, VocabCard } from "@/lib/db";

const progressSchema = z.object({
  bookId: z.string().min(1),
  chapterIndex: z.number().int().min(0),
  paragraphId: z.string().min(1),
  percent: z.number().min(0).max(100),
  updatedAt: z.number().int().min(0),
});

const vocabSchema = z.object({
  id: z.string().min(1),
  lemma: z.string().min(1),
  word: z.string().min(1),
  forms: z.array(z.string()),
  ipa: z.string().optional(),
  pos: z.string().optional(),
  cefr: z.string().optional(),
  meaningVi: z.string().optional(),
  meaningEn: z.string().optional(),
  contextSentence: z.string().optional(),
  bookId: z.string().optional(),
  chapterIndex: z.number().int().optional(),
  paragraphId: z.string().optional(),
  fsrs: z.record(z.string(), z.unknown()),
  createdAt: z.number().int().min(0),
  updatedAt: z.number().int().min(0),
});

const syncSchema = z.object({
  progress: z.array(progressSchema).default([]),
  vocab: z.array(vocabSchema).default([]),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const parsed = syncSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dữ liệu đồng bộ không hợp lệ" }, { status: 400 });

  const { db } = await getAuthContext();
  if (!db) {
    return NextResponse.json({ progress: parsed.data.progress, vocab: parsed.data.vocab, localOnly: true });
  }

  for (const p of parsed.data.progress) {
    await db
      .prepare(
        `INSERT INTO user_progress (user_id, book_id, chapter_index, paragraph_id, percent, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(user_id, book_id) DO UPDATE SET
           chapter_index = excluded.chapter_index,
           paragraph_id = excluded.paragraph_id,
           percent = excluded.percent,
           updated_at = excluded.updated_at
         WHERE excluded.updated_at > user_progress.updated_at`,
      )
      .bind(user.id, p.bookId, p.chapterIndex, p.paragraphId, p.percent, p.updatedAt)
      .run();
  }

  for (const v of parsed.data.vocab) {
    await db
      .prepare(
        `INSERT INTO user_vocab (
           user_id, id, lemma, word, forms_json, ipa, pos, cefr, meaning_vi, meaning_en,
           context_sentence, book_id, chapter_index, paragraph_id, fsrs_json, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)
         ON CONFLICT(user_id, id) DO UPDATE SET
           word = excluded.word,
           forms_json = excluded.forms_json,
           ipa = excluded.ipa,
           pos = excluded.pos,
           cefr = excluded.cefr,
           meaning_vi = excluded.meaning_vi,
           meaning_en = excluded.meaning_en,
           context_sentence = excluded.context_sentence,
           fsrs_json = excluded.fsrs_json,
           updated_at = excluded.updated_at
         WHERE excluded.updated_at > user_vocab.updated_at`,
      )
      .bind(
        user.id,
        v.id,
        v.lemma,
        v.word,
        JSON.stringify(v.forms),
        v.ipa ?? null,
        v.pos ?? null,
        v.cefr ?? null,
        v.meaningVi ?? null,
        v.meaningEn ?? null,
        v.contextSentence ?? null,
        v.bookId ?? null,
        v.chapterIndex ?? null,
        v.paragraphId ?? null,
        JSON.stringify(v.fsrs),
        v.createdAt,
        v.updatedAt,
      )
      .run();
  }

  const progRows = await db
    .prepare("SELECT book_id, chapter_index, paragraph_id, percent, updated_at FROM user_progress WHERE user_id = ?1")
    .bind(user.id)
    .all<{ book_id: string; chapter_index: number; paragraph_id: string; percent: number; updated_at: number }>();

  const vocabRows = await db
    .prepare(
      `SELECT id, lemma, word, forms_json, ipa, pos, cefr, meaning_vi, meaning_en,
              context_sentence, book_id, chapter_index, paragraph_id, fsrs_json, created_at, updated_at
       FROM user_vocab WHERE user_id = ?1`,
    )
    .bind(user.id)
    .all<{
      id: string;
      lemma: string;
      word: string;
      forms_json: string;
      ipa: string | null;
      pos: string | null;
      cefr: string | null;
      meaning_vi: string | null;
      meaning_en: string | null;
      context_sentence: string | null;
      book_id: string | null;
      chapter_index: number | null;
      paragraph_id: string | null;
      fsrs_json: string;
      created_at: number;
      updated_at: number;
    }>();

  const progress: ProgressRow[] = progRows.results.map((r) => ({
    bookId: r.book_id,
    chapterIndex: Number(r.chapter_index),
    paragraphId: r.paragraph_id,
    percent: Number(r.percent),
    updatedAt: Number(r.updated_at),
  }));

  const vocab: VocabCard[] = vocabRows.results.map((r) => ({
    id: r.id,
    lemma: r.lemma,
    word: r.word,
    forms: JSON.parse(r.forms_json) as string[],
    ipa: r.ipa ?? undefined,
    pos: r.pos ?? undefined,
    cefr: r.cefr ?? undefined,
    meaningVi: r.meaning_vi ?? undefined,
    meaningEn: r.meaning_en ?? undefined,
    contextSentence: r.context_sentence ?? undefined,
    bookId: r.book_id ?? undefined,
    chapterIndex: r.chapter_index ?? undefined,
    paragraphId: r.paragraph_id ?? undefined,
    fsrs: JSON.parse(r.fsrs_json) as VocabCard["fsrs"],
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }));

  return NextResponse.json({ progress, vocab }, { headers: { "cache-control": "no-store" } });
}
