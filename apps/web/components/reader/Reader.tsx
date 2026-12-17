"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { BookManifest, Chapter } from "@readixy/content-schema";
import { cacheManifest, loadChapter, preloadChapter } from "@/lib/content-client";
import { db } from "@/lib/db";
import { ensureDictionary } from "@/lib/dictionary";
import { FONT_STACKS } from "@/lib/fonts";
import { primaryTitle, secondaryTitle } from "@/lib/display";
import { useApplyTheme, useMediaQuery } from "@/lib/hooks";
import { computePercent, saveProgress } from "@/lib/progress";
import { useEffectiveSettings, useSettings } from "@/lib/settings";
import { syncWithServer, useAuthUser, usePersonalLibrary } from "@/lib/sync";
import { lemmatizerReady } from "@/lib/lemmatize";
import { buildVocabIndex } from "@/lib/vocab";
import { Popover } from "../common/Popover";
import { ParagraphView, type EffectiveMode } from "./ParagraphView";
import { MODES, SettingsPanel } from "./SettingsPanel";
import { WordPopup, type WordSelection } from "./WordPopup";

interface Props {
  manifest: BookManifest;
  /** ?c= trên URL; không có thì mở theo tiến độ đã lưu */
  requestedChapter?: number;
}

export function Reader({ manifest, requestedChapter }: Props) {
  const bookId = manifest.book_id;
  const user = useAuthUser();
  const { byId, upsertBook, removeBook } = usePersonalLibrary(Boolean(user));
  const savedEntry = byId.get(bookId);
  const settings = useEffectiveSettings(bookId);
  const updateSettings = useSettings((s) => s.update);
  useApplyTheme(settings.theme);
  const wide = useMediaQuery("(min-width: 1024px)");
  // Sách chưa có văn bản tiếng Anh song song: chỉ đọc được bản tiếng Việt.
  const bilingual = manifest.languages.includes("en") && manifest.languages.includes("vi");
  const mode: EffectiveMode = !bilingual ? "single" : settings.mode === "auto" ? (wide ? "parallel" : "peek") : settings.mode;
  const singleLang = bilingual ? settings.singleLang : manifest.languages[0];

  const [chapterIndex, setChapterIndex] = useState<number | null>(requestedChapter ?? null);
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<"toc" | "settings" | null>(null);
  const [selection, setSelection] = useState<WordSelection | null>(null);
  const scrollTarget = useRef<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [chapterPct, setChapterPct] = useState(0);

  // 1. Xác định chương mở đầu: URL > tiến độ đã lưu > chương 0.
  useEffect(() => {
    cacheManifest(manifest).catch(() => {});
    ensureDictionary().catch(() => {}); // tải nền; lỗi thì popup sẽ hỏi server
    if (requestedChapter !== undefined) return;
    db.progress.get(bookId).then((p) => {
      if (p && p.chapterIndex < manifest.chapters.length) {
        scrollTarget.current = p.paragraphId;
        setChapterIndex(p.chapterIndex);
      } else setChapterIndex(0);
    });
  }, [bookId, manifest, requestedChapter]);

  // 2. Tải chương hiện tại, tải trước chương kế tiếp, đồng bộ ?c= trên URL.
  useEffect(() => {
    if (chapterIndex === null) return;
    let alive = true;
    setError(null);
    setSelection(null);
    loadChapter(bookId, chapterIndex)
      .then((ch) => {
        if (!alive) return;
        setChapter(ch);
        if (chapterIndex + 1 < manifest.chapters.length) preloadChapter(bookId, chapterIndex + 1);
      })
      .catch(() => alive && setError("Không tải được chương này. Kiểm tra kết nối mạng rồi thử lại."));
    const url = new URL(window.location.href);
    url.searchParams.set("c", String(chapterIndex));
    window.history.replaceState(window.history.state, "", url);
    return () => {
      alive = false;
    };
  }, [bookId, chapterIndex, manifest.chapters.length]);

  // 3. Sau khi chương render: cuộn tới đoạn đã đọc dở (hoặc đầu chương).
  useEffect(() => {
    if (!chapter || chapter.index !== chapterIndex) return;
    const target = scrollTarget.current;
    scrollTarget.current = null;
    const el = target ? contentRef.current?.querySelector(`[data-pid="${CSS.escape(target)}"]`) : null;
    if (el) el.scrollIntoView({ block: "start" });
    else window.scrollTo({ top: 0 });
  }, [chapter, chapterIndex]);

  // 4. Theo dõi đoạn đang đọc → lưu tiến độ (debounce 600 ms + khi ẩn tab).
  //    "Đoạn đang đọc" = đoạn đầu tiên chưa bị cuộn qua mép dưới thanh công cụ;
  //    đã cuộn tới đáy trang thì là đoạn cuối (để chương ngắn vẫn đạt 100%).
  useEffect(() => {
    if (!chapter || !contentRef.current) return;
    const nodes = [...contentRef.current.querySelectorAll<HTMLElement>("[data-pid]")];
    if (!nodes.length) return;
    const TOOLBAR = 72;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let frame = 0;
    let pending: { pid: string; pct: number } | null = null;
    let lastIdx = -1;

    const flush = () => {
      if (pending) saveProgress(bookId, chapter.index, pending.pid, pending.pct);
      pending = null;
    };
    const measure = () => {
      frame = 0;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let idx = atBottom ? nodes.length - 1 : nodes.findIndex((n) => n.getBoundingClientRect().bottom > TOOLBAR + 8);
      if (idx < 0) idx = nodes.length - 1;
      if (idx === lastIdx) return;
      lastIdx = idx;
      setChapterPct(nodes.length > 1 ? (idx / (nodes.length - 1)) * 100 : 100);
      pending = {
        pid: nodes[idx].dataset.pid!,
        pct: computePercent(chapter.index, manifest.chapters.length, idx, nodes.length),
      };
      clearTimeout(timer);
      timer = setTimeout(flush, 600);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(measure);
    };
    const onHide = () => document.visibilityState === "hidden" && flush();
    // Đo lần đầu sau khi bước 3 đã cuộn tới vị trí cũ.
    frame = requestAnimationFrame(measure);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      document.removeEventListener("visibilitychange", onHide);
      clearTimeout(timer);
      flush();
    };
  }, [bookId, chapter, manifest.chapters.length, mode, singleLang]);

  // Memory Highlight: chỉ tính lại khi bộ thẻ thay đổi.
  const cards = useLiveQuery(() => db.cards.toArray(), []);
  // lemmatizer nạp động: tô lại khi có (để "grapes" khớp thẻ "grape")
  const [lemmaReady, setLemmaReady] = useState(false);
  useEffect(() => {
    void lemmatizerReady.then(() => setLemmaReady(true));
  }, []);
  const vocab = useMemo(
    () => (settings.memoryHighlight && cards ? buildVocabIndex(cards) : null),
    // lemmaReady: Map mới → ParagraphView render lại với dạng gốc
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cards, settings.memoryHighlight, lemmaReady],
  );

  // Chạm từ: một listener cho cả chương (event delegation) thay vì hàng nghìn listener.
  const onContentClick = useCallback(
    (e: React.MouseEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-w]");
      if (!el || !chapter) return;
      const pid = el.closest<HTMLElement>("[data-pid]")?.dataset.pid;
      const paragraph = chapter.paragraphs.find((p) => p.id === pid);
      if (!paragraph) return;
      contentRef.current?.querySelectorAll(".word-active").forEach((n) => n.classList.remove("word-active"));
      el.classList.add("word-active");
      setSelection({ word: el.dataset.w!, offset: Number(el.dataset.o), paragraph, rect: el.getBoundingClientRect() });
    },
    [chapter],
  );
  const closePopup = useCallback(() => {
    contentRef.current?.querySelectorAll(".word-active").forEach((n) => n.classList.remove("word-active"));
    setSelection(null);
  }, []);

  const goTo = (i: number) => {
    if (i < 0 || i >= manifest.chapters.length) return;
    setPanel(null);
    setChapterIndex(i);
  };

  const ref = chapterIndex !== null ? manifest.chapters[chapterIndex] : undefined;
  const isParallelWide = mode === "parallel" && wide;
  const columnWidth = isParallelWide ? `min(100%, ${settings.maxWidth * 2 + 6}ch)` : `min(100%, ${settings.maxWidth}ch)`;

  return (
    <div className="min-h-dvh">
      {/* Thanh công cụ */}
      <header className="sticky top-0 z-30 border-b border-border bg-bg/90 font-sans backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3">
          <Link href="/" className="rounded-lg px-2 py-1 text-lg text-muted hover:text-fg" aria-label="Về thư viện">
            ←
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{primaryTitle(manifest.title)}</p>
            <p className="truncate text-xs text-muted">{ref ? primaryTitle(ref.title) : "…"}</p>
          </div>
          <div className="relative flex items-center gap-1">
            {bilingual && <select
              value={settings.mode}
              onChange={(e) => updateSettings(bookId, { mode: e.target.value as typeof settings.mode })}
              className="hidden h-9 rounded-lg border border-border bg-card px-2 text-sm sm:block"
              aria-label="Chế độ đọc"
            >
              {MODES.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>}
            {user && (
              <button
                type="button"
                onClick={() => {
                  void (savedEntry ? removeBook(bookId) : upsertBook(bookId, { shelf: "reading" }));
                  void syncWithServer();
                }}
                className={`h-9 rounded-lg px-2.5 text-sm transition-colors ${
                  savedEntry ? "bg-accent/15 text-accent" : "hover:bg-border/50"
                }`}
                title={savedEntry ? "Đã lưu trong tủ sách (bấm để bỏ)" : "Lưu vào tủ sách"}
                aria-label={savedEntry ? "Đã lưu trong tủ sách" : "Lưu vào tủ sách"}
              >
                {savedEntry ? "★" : "☆"}
              </button>
            )}
            <button
              data-popover-trigger
              onClick={() => setPanel(panel === "toc" ? null : "toc")}
              className="h-9 rounded-lg px-2.5 text-sm hover:bg-border/50"
              aria-label="Mục lục"
              aria-expanded={panel === "toc"}
            >
              ☰
            </button>
            <button
              data-popover-trigger
              onClick={() => setPanel(panel === "settings" ? null : "settings")}
              className="h-9 rounded-lg px-2.5 text-sm font-semibold hover:bg-border/50"
              aria-label="Cài đặt hiển thị"
              aria-expanded={panel === "settings"}
            >
              Aa
            </button>
            <Popover open={panel === "toc"} onClose={() => setPanel(null)}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Mục lục</h3>
              <ol className="space-y-0.5">
                {manifest.chapters.map((c) => (
                  <li key={c.index}>
                    <button
                      onClick={() => goTo(c.index)}
                      className={`w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-border/40 ${c.index === chapterIndex ? "font-semibold text-accent" : ""}`}
                    >
                      {primaryTitle(c.title)}
                      {secondaryTitle(c.title) && <span className="block text-xs text-muted">{secondaryTitle(c.title)}</span>}
                    </button>
                  </li>
                ))}
              </ol>
            </Popover>
            <Popover open={panel === "settings"} onClose={() => setPanel(null)}>
              <SettingsPanel bookId={bookId} settings={settings} bilingual={bilingual} />
            </Popover>
          </div>
        </div>
        <div className="h-0.5 bg-border/50">
          <div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${chapterPct}%` }} />
        </div>
      </header>

      {/* Nội dung chương */}
      <main className="px-5 pb-24 pt-8 sm:px-8">
        <article
          ref={contentRef}
          onClick={onContentClick}
          className="mx-auto"
          style={{
            width: columnWidth,
            fontFamily: FONT_STACKS[settings.font].css,
            fontSize: settings.fontSize,
            lineHeight: settings.lineHeight,
          }}
        >
          {error && (
            <div className="rounded-xl border border-border bg-card p-6 text-center font-sans">
              <p className="mb-3">{error}</p>
              <button onClick={() => setChapterIndex((i) => (i === null ? 0 : i))} className="rounded-lg bg-fg px-4 py-2 text-sm text-bg">
                Thử lại
              </button>
            </div>
          )}
          {!error && (!chapter || chapter.index !== chapterIndex) && <ChapterSkeleton />}
          {!error && chapter && chapter.index === chapterIndex && ref && (
            <>
              <header className="mb-10 text-center">
                <p className="font-sans text-xs uppercase tracking-[0.25em] text-muted">
                  {chapterIndex + 1} / {manifest.chapters.length}
                </p>
                <h1 className="mt-2 text-[1.6em] font-semibold leading-tight">{mode === "single" ? (ref.title[singleLang] ?? primaryTitle(ref.title)) : (ref.title.en ?? primaryTitle(ref.title))}</h1>
                {mode !== "single" && ref.title.en && ref.title.vi && <p className="mt-1 text-[0.9em] text-muted">{ref.title.vi}</p>}
                {!bilingual && chapterIndex === 0 && (
                  <p className="mx-auto mt-4 max-w-md rounded-lg bg-[var(--peek)] px-3 py-2 font-sans text-xs text-muted">
                    Sách này hiện chỉ có bản tiếng Việt. Đọc song ngữ và chạm để tra từ sẽ bật khi có bản tiếng Anh song song.
                  </p>
                )}
              </header>
              <div className="space-y-[1.1em]">
                {chapter.paragraphs.map((p) => (
                  <ParagraphView
                    key={p.id}
                    paragraph={p}
                    mode={mode}
                    singleLang={singleLang}
                    vocab={vocab}
                    wide={wide}
                    parallelRatio={settings.parallelRatio}
                  />
                ))}
              </div>
              <nav className="mt-16 flex items-center justify-between gap-3 border-t border-border pt-6 font-sans text-sm">
                <button
                  onClick={() => goTo(chapterIndex - 1)}
                  disabled={chapterIndex === 0}
                  className="rounded-lg border border-border px-4 py-2 disabled:opacity-30"
                >
                  ← Chương trước
                </button>
                {chapterIndex + 1 < manifest.chapters.length ? (
                  <button onClick={() => goTo(chapterIndex + 1)} className="rounded-lg bg-accent px-4 py-2 font-medium text-accent-fg">
                    Chương sau →
                  </button>
                ) : (
                  <Link href="/" className="rounded-lg bg-accent px-4 py-2 font-medium text-accent-fg">
                    Hết sách · Về thư viện
                  </Link>
                )}
              </nav>
            </>
          )}
        </article>
      </main>

      {selection && chapterIndex !== null && (
        <WordPopup selection={selection} bookId={bookId} chapterIndex={chapterIndex} onClose={closePopup} />
      )}
    </div>
  );
}

function ChapterSkeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-label="Đang tải chương">
      <div className="mx-auto mb-10 h-8 w-1/2 rounded bg-border/60" />
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-4 rounded bg-border/50" style={{ width: `${92 - (i % 3) * 12}%` }} />
      ))}
    </div>
  );
}
