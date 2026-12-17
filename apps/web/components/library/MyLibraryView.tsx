"use client";
import { useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import type { BookSummary } from "@readixy/content-schema";
import { db } from "@/lib/db";
import { primaryTitle } from "@/lib/display";
import { BOOK_SHELVES, type BookShelf } from "@/lib/library-types";
import { syncWithServer, useAuthUser, usePersonalLibrary } from "@/lib/sync";
import { BookCover } from "./BookCover";

type Tab = "all" | BookShelf | "favorite";

export function MyLibraryView({ catalog }: { catalog: BookSummary[] }) {
  const user = useAuthUser();
  const { items, loading, upsertBook, removeBook } = usePersonalLibrary(Boolean(user));
  const [tab, setTab] = useState<Tab>("all");
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const progress = useLiveQuery(async () => new Map((await db.progress.toArray()).map((p) => [p.bookId, p])), []);

  if (user === undefined) {
    return <p className="py-16 text-center text-sm text-muted">Đang kiểm tra đăng nhập…</p>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-border bg-card p-8 text-center">
        <h1 className="font-serif text-2xl font-semibold">Tủ sách cá nhân</h1>
        <p className="text-sm text-muted">
          Đăng nhập bằng tài khoản Google để lưu kệ sách riêng (Đang đọc, Muốn đọc, Đã đọc), đánh dấu yêu thích và đồng bộ tiến độ đọc cùng từ vựng FSRS giữa các thiết bị.
        </p>
        <a
          href="/api/auth/google?next=/my"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-fg px-5 py-2.5 text-sm font-medium text-bg transition-opacity hover:opacity-90"
        >
          Đăng nhập bằng Google
        </a>
      </div>
    );
  }

  const catalogById = new Map(catalog.map((b) => [b.bookId, b]));
  const joined = items
    .map((entry) => ({ entry, book: catalogById.get(entry.bookId), prog: progress?.get(entry.bookId) }))
    .filter((x): x is { entry: (typeof items)[number]; book: BookSummary; prog: typeof x.prog } => Boolean(x.book));

  const filtered = joined.filter(({ entry }) => {
    if (tab === "all") return true;
    if (tab === "favorite") return entry.isFavorite;
    return entry.shelf === tab;
  });

  const handleSync = async () => {
    setSyncing(true);
    setSyncMsg(null);
    const ok = await syncWithServer();
    setSyncing(false);
    setSyncMsg(ok ? "Đã đồng bộ" : "Đồng bộ thất bại");
  };

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "all", label: "Tất cả", count: joined.length },
    ...BOOK_SHELVES.map((s) => ({
      id: s.id,
      label: s.label,
      count: joined.filter((x) => x.entry.shelf === s.id).length,
    })),
    { id: "favorite", label: "Yêu thích", count: joined.filter((x) => x.entry.isFavorite).length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {user.avatarUrl && <img src={user.avatarUrl} alt="" className="size-10 rounded-full border border-border" />}
          <div>
            <h1 className="font-serif text-xl font-semibold">Tủ sách của {user.name ?? user.email}</h1>
            <p className="text-xs text-muted">{user.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {syncMsg && <span className="text-xs text-muted">{syncMsg}</span>}
          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm hover:bg-border/40 disabled:opacity-50"
          >
            {syncing ? "Đang đồng bộ…" : "Đồng bộ ngay"}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Kệ sách">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-3.5 py-1.5 text-sm transition-colors ${
              tab === t.id ? "bg-fg text-bg" : "border border-border bg-card text-muted hover:text-fg"
            }`}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      {loading && joined.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted">Đang tải tủ sách…</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center">
          <p className="text-sm text-muted">Chưa có sách nào trong mục này.</p>
          <Link href="/" className="mt-3 inline-block text-sm font-medium text-accent hover:underline">
            Khám phá thư viện →
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(({ entry, book, prog }) => (
            <li key={book.bookId} className="flex gap-3.5 rounded-xl border border-border bg-card p-3.5">
              <Link href={`/read/${book.bookId}`} className="w-20 shrink-0">
                <BookCover book={book} compact />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                <div>
                  <Link href={`/read/${book.bookId}`} className="line-clamp-2 text-sm font-medium leading-snug hover:underline">
                    {primaryTitle(book.title)}
                  </Link>
                  <p className="truncate text-xs text-muted">{book.author}</p>
                  {prog && (
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-1 flex-1 overflow-hidden rounded-full bg-border">
                        <div className="h-full rounded-full bg-accent" style={{ width: `${prog.percent}%` }} />
                      </div>
                      <span className="text-[10px] tabular-nums text-muted">{Math.round(prog.percent)}%</span>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={entry.shelf}
                    onChange={(e) => void upsertBook(book.bookId, { shelf: e.target.value as BookShelf })}
                    className="h-7 rounded border border-border bg-bg px-2 text-xs"
                    aria-label="Chuyển kệ"
                  >
                    {BOOK_SHELVES.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void upsertBook(book.bookId, { isFavorite: !entry.isFavorite })}
                    className={`h-7 rounded border px-2 text-xs ${
                      entry.isFavorite ? "border-accent bg-accent/15 text-accent" : "border-border text-muted hover:text-fg"
                    }`}
                    title={entry.isFavorite ? "Bỏ yêu thích" : "Yêu thích"}
                  >
                    {entry.isFavorite ? "♥" : "♡"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeBook(book.bookId)}
                    className="ml-auto h-7 rounded px-2 text-xs text-muted hover:bg-border/40 hover:text-fg"
                    title="Xoá khỏi tủ sách"
                  >
                    Xoá
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
