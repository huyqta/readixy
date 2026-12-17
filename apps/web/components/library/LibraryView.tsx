"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { CEFR_LEVELS, type BookSummary } from "@readixy/content-schema";
import { BOOK_CATEGORIES } from "@/lib/categories";
import { db } from "@/lib/db";
import { primaryTitle } from "@/lib/display";
import { useAuthUser, usePersonalLibrary } from "@/lib/sync";
import { BookCover } from "./BookCover";

interface Props {
  books: BookSummary[];
  q?: string;
  level?: string;
  category?: string;
}

export function LibraryView({ books, q, level, category }: Props) {
  const user = useAuthUser();
  const { byId, upsertBook, removeBook } = usePersonalLibrary(Boolean(user));
  const progress = useLiveQuery(async () => new Map((await db.progress.toArray()).map((p) => [p.bookId, p])), []);
  const continueReading = books
    .map((b) => ({ book: b, p: progress?.get(b.bookId) }))
    .filter((x) => x.p)
    .sort((a, b) => b.p!.updatedAt - a.p!.updatedAt)[0];

  return (
    <div className="space-y-8">
      {continueReading && (
        <Link
          href={`/read/${continueReading.book.bookId}`}
          className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-md"
        >
          <div className="w-12 shrink-0 self-start">
            <BookCover book={continueReading.book} compact />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs uppercase tracking-wider text-muted">Đọc tiếp</p>
            <p className="truncate font-serif text-lg font-semibold">{primaryTitle(continueReading.book.title)}</p>
            <ProgressBar percent={continueReading.p!.percent} />
          </div>
        </Link>
      )}

      <form className="flex flex-wrap items-center gap-2" role="search">
        <input
          name="q"
          defaultValue={q}
          placeholder="Tìm theo tên sách, tác giả…"
          className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 text-sm outline-none focus:ring-2 focus:ring-accent/40"
        />
        <select
          name="category"
          defaultValue={category ?? ""}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          className="h-10 rounded-lg border border-border bg-card px-3 text-sm"
          aria-label="Thể loại"
        >
          <option value="">Mọi thể loại</option>
          {BOOK_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
        <select
          name="level"
          defaultValue={level ?? ""}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          className="h-10 rounded-lg border border-border bg-card px-3 text-sm"
          aria-label="Trình độ"
        >
          <option value="">Mọi trình độ</option>
          {CEFR_LEVELS.map((l) => (
            <option key={l} value={l}>{l}</option>
          ))}
        </select>
        <button className="h-10 rounded-lg bg-fg px-4 text-sm font-medium text-bg">Lọc</button>
      </form>

      {books.length === 0 ? (
        <p className="py-16 text-center text-muted">Không tìm thấy sách phù hợp.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {books.map((b) => {
            const p = progress?.get(b.bookId);
            const saved = byId.get(b.bookId);
            return (
              <li key={b.bookId} className="group relative">
                <Link href={`/read/${b.bookId}`} className="block space-y-2">
                  <div className="transition-transform group-hover:-translate-y-0.5">
                    <BookCover book={b} />
                  </div>
                  <div>
                    <p className="line-clamp-2 text-sm font-medium leading-snug">{primaryTitle(b.title)}</p>
                    <p className="truncate text-xs text-muted">
                      {b.author}
                      {b.cefrLevel && <span className="ml-1.5 rounded bg-border/70 px-1 py-px text-[10px] font-semibold text-fg">{b.cefrLevel}</span>}
                      {b.hasEnglish && b.hasTranslation && <span className="ml-1 rounded bg-accent/15 px-1 py-px text-[10px] font-semibold text-accent">EN·VI</span>}
                    </p>
                    {p && <ProgressBar percent={p.percent} />}
                  </div>
                </Link>
                {user && (
                  <button
                    type="button"
                    onClick={() => void (saved ? removeBook(b.bookId) : upsertBook(b.bookId, { shelf: p ? "reading" : "want" }))}
                    className={`absolute right-2 top-2 rounded-full px-2 py-0.5 text-xs shadow-sm backdrop-blur transition-opacity ${
                      saved
                        ? "bg-accent text-accent-fg opacity-100"
                        : "bg-bg/85 text-fg opacity-0 group-hover:opacity-100 focus:opacity-100"
                    }`}
                    title={saved ? "Bỏ khỏi tủ sách" : "Lưu vào tủ sách"}
                  >
                    {saved ? "✓" : "+"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ProgressBar({ percent }: { percent: number }) {
  return (
    <div className="mt-1.5 flex items-center gap-2" aria-label={`Đã đọc ${Math.round(percent)}%`}>
      <div className="h-1 flex-1 overflow-hidden rounded-full bg-border">
        <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
      </div>
      <span className="text-[10px] tabular-nums text-muted">{Math.round(percent)}%</span>
    </div>
  );
}
