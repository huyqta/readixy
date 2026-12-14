"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { DictEntry, Paragraph } from "@readixy/content-schema";
import { db } from "@/lib/db";
import { lookup } from "@/lib/dictionary";
import { statusOf } from "@/lib/fsrs";
import { useMediaQuery } from "@/lib/hooks";
import { sentenceAt } from "@/lib/text";
import { saveCard } from "@/lib/vocab";

export interface WordSelection {
  word: string;
  offset: number;
  paragraph: Paragraph;
  rect: DOMRect;
}

interface Props {
  selection: WordSelection;
  bookId: string;
  chapterIndex: number;
  onClose: () => void;
}

function speak(text: string) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = 0.9;
  speechSynthesis.speak(u);
}

export function WordPopup({ selection, bookId, chapterIndex, onClose }: Props) {
  const { word, offset, paragraph, rect } = selection;
  const [entry, setEntry] = useState<DictEntry | null | undefined>(undefined);
  const wide = useMediaQuery("(min-width: 640px)");
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const sentence = sentenceAt(paragraph.en ?? "", paragraph.sentences?.en, offset);

  useEffect(() => {
    let alive = true;
    setEntry(undefined);
    lookup(word).then((e) => alive && setEntry(e), () => alive && setEntry(null));
    return () => {
      alive = false;
    };
  }, [word]);

  const card = useLiveQuery(() => (entry ? db.cards.where("lemma").equals(entry.headword).first() : undefined), [entry?.headword]);

  // Desktop: đặt popup dưới từ (hoặc trên nếu thiếu chỗ). Mobile: bottom sheet.
  useLayoutEffect(() => {
    if (!wide || !ref.current) return setPos(null);
    const h = ref.current.offsetHeight;
    const w = ref.current.offsetWidth;
    const below = rect.bottom + 8 + h < window.innerHeight;
    setPos({
      top: below ? rect.bottom + 8 : Math.max(8, rect.top - 8 - h),
      left: Math.min(window.innerWidth - w - 12, Math.max(12, rect.left + rect.width / 2 - w / 2)),
    });
  }, [wide, rect, entry, card]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = () =>
    entry && saveCard({ entry, word, contextSentence: sentence, bookId, chapterIndex, paragraphId: paragraph.id });

  const highlighted = (() => {
    const i = sentence.toLowerCase().indexOf(word.toLowerCase());
    if (i < 0) return sentence;
    return (
      <>
        {sentence.slice(0, i)}
        <mark className="rounded bg-accent/20 px-0.5 text-fg">{sentence.slice(i, i + word.length)}</mark>
        {sentence.slice(i + word.length)}
      </>
    );
  })();

  return (
    <>
      {!wide && <div className="fixed inset-0 z-40 bg-black/20" onClick={onClose} aria-hidden />}
      <div
        ref={ref}
        role="dialog"
        aria-label={`Nghĩa của từ ${word}`}
        data-word-popup
        className={`fixed z-50 border border-border bg-card font-sans text-fg shadow-2xl ${
          wide ? "w-80 rounded-xl" : "inset-x-0 bottom-0 rounded-t-2xl pb-[max(1rem,env(safe-area-inset-bottom))]"
        }`}
        style={wide ? (pos ? { top: pos.top, left: pos.left } : { visibility: "hidden", top: 0, left: 0 }) : undefined}
      >
        <div className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-semibold">{entry?.headword ?? word.toLowerCase()}</span>
                {entry?.cefr && <span className="rounded bg-fg px-1.5 text-[11px] font-bold text-bg">{entry.cefr}</span>}
              </div>
              {entry && (
                <div className="flex items-center gap-2 text-sm text-muted">
                  {(entry.ipa.us ?? entry.ipa.uk) && <span>{entry.ipa.us ?? entry.ipa.uk}</span>}
                  <button onClick={() => speak(entry.headword)} className="rounded px-1 hover:bg-border/50" aria-label="Nghe phát âm">
                    🔊
                  </button>
                </div>
              )}
            </div>
            <button onClick={onClose} className="rounded-md px-2 text-lg leading-none text-muted hover:bg-border/50" aria-label="Đóng">
              ×
            </button>
          </div>

          {entry === undefined && <p className="text-sm text-muted">Đang tra…</p>}
          {entry === null && (
            <p className="text-sm text-muted">
              Chưa có “{word}” trong từ điển. Giải thích bằng AI theo ngữ cảnh sẽ có ở bản sau.
            </p>
          )}
          {entry && (
            <ol className="space-y-1 text-[15px]">
              {entry.senses.map((s, i) => (
                <li key={i}>
                  {s.pos && <span className="mr-1.5 text-xs italic text-muted">{s.pos}</span>}
                  {s.vi ? (
                    <>
                      {s.vi}
                      {s.en && <span lang="en" className="block text-xs text-muted">{s.en}</span>}
                    </>
                  ) : (
                    <span lang="en">{s.en}</span>
                  )}
                  {s.example && <span lang="en" className="block font-serif text-xs italic text-muted">“{s.example}”</span>}
                </li>
              ))}
            </ol>
          )}

          <p lang="en" className="rounded-lg bg-[var(--peek)] px-3 py-2 font-serif text-sm leading-relaxed">{highlighted}</p>

          {entry &&
            (card ? (
              <p className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                <span>✓ Đã lưu vào bộ thẻ</span>
                <span className={`text-xs font-semibold ${statusOf(card.fsrs) === "mastered" ? "text-accent" : "text-[var(--learning)]"}`}>
                  {statusOf(card.fsrs) === "mastered" ? "Đã thuộc" : "Đang học"}
                </span>
              </p>
            ) : (
              <button onClick={save} className="w-full rounded-lg bg-accent py-2 text-sm font-semibold text-accent-fg hover:opacity-90">
                Học từ này
              </button>
            ))}
        </div>
      </div>
    </>
  );
}
