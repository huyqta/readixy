import Dexie, { type EntityTable } from "dexie";
import type { BookManifest, Chapter, DictEntry } from "@readixy/content-schema";
import type { FsrsCard, ReviewLog } from "./fsrs";

/**
 * Kho local-first trên IndexedDB. Mọi thao tác của người dùng ghi vào đây trước;
 * M3 sẽ thêm outbox đồng bộ lên Supabase dựa trên `updatedAt`.
 */
export interface ProgressRow {
  bookId: string;
  chapterIndex: number;
  paragraphId: string;
  /** 0–100, tính theo vị trí chương + đoạn trong sách */
  percent: number;
  updatedAt: number;
}

export interface CachedManifest {
  bookId: string;
  manifest: BookManifest;
  cachedAt: number;
}

export interface CachedChapter {
  bookId: string;
  index: number;
  chapter: Chapter;
  cachedAt: number;
}

export interface VocabCard {
  id: string;
  /** headword trong từ điển (dạng gốc) — khóa duy nhất mỗi người dùng */
  lemma: string;
  /** dạng từ người dùng đã chạm vào */
  word: string;
  /** các biến thể (went, gone…) để Memory Highlight nhận ra */
  forms: string[];
  ipa?: string;
  pos?: string;
  cefr?: string;
  /** nghĩa tiếng Việt (nếu từ điển có) */
  meaningVi?: string;
  /** định nghĩa tiếng Anh (Oxford / MW learner) */
  meaningEn?: string;
  contextSentence?: string;
  bookId?: string;
  chapterIndex?: number;
  paragraphId?: string;
  fsrs: FsrsCard;
  createdAt: number;
  updatedAt: number;
}

export interface ReviewLogRow extends ReviewLog {
  id?: number;
  cardId: string;
}

export interface MetaRow {
  key: string;
  value: string;
}

export class ReadixyDB extends Dexie {
  progress!: EntityTable<ProgressRow, "bookId">;
  manifests!: EntityTable<CachedManifest, "bookId">;
  chapters!: Dexie.Table<CachedChapter, [string, number]>;
  dictionary!: EntityTable<DictEntry, "headword">;
  cards!: EntityTable<VocabCard, "id">;
  reviewLogs!: EntityTable<ReviewLogRow, "id">;
  meta!: EntityTable<MetaRow, "key">;

  constructor(name = "readixy") {
    super(name);
    this.version(1).stores({
      progress: "bookId, updatedAt",
      manifests: "bookId",
      chapters: "[bookId+index], bookId",
      dictionary: "headword, *forms",
      cards: "id, &lemma, fsrs.due, updatedAt",
      reviewLogs: "++id, cardId, review",
      meta: "key",
    });
  }
}

export const db = new ReadixyDB();
