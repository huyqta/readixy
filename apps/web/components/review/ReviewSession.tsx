"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type VocabCard } from "@/lib/db";
import { formatInterval, previewDue, Rating, statusOf, type Grade } from "@/lib/fsrs";
import { cardMeaning, deleteCard, dueCards, gradeCard } from "@/lib/vocab";

const GRADES: { grade: Grade; label: string; key: string; cls: string }[] = [
  { grade: Rating.Again, label: "Quên", key: "1", cls: "border-red-400/50 hover:bg-red-500/10" },
  { grade: Rating.Hard, label: "Khó", key: "2", cls: "border-amber-400/50 hover:bg-amber-500/10" },
  { grade: Rating.Good, label: "Tốt", key: "3", cls: "border-accent/50 hover:bg-accent/10" },
  { grade: Rating.Easy, label: "Dễ", key: "4", cls: "border-sky-400/50 hover:bg-sky-500/10" },
];

function Highlighted({ sentence, words }: { sentence: string; words: string[] }) {
  const lower = sentence.toLowerCase();
  const w = words.find((x) => lower.includes(x.toLowerCase()));
  if (!w) return <>{sentence}</>;
  const i = lower.indexOf(w.toLowerCase());
  return (
    <>
      {sentence.slice(0, i)}
      <strong className="text-accent">{sentence.slice(i, i + w.length)}</strong>
      {sentence.slice(i + w.length)}
    </>
  );
}

export function ReviewSession() {
  const [queue, setQueue] = useState<VocabCard[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(0);
  const allCards = useLiveQuery(() => db.cards.orderBy("fsrs.due").toArray(), []);

  const reload = useCallback(() => dueCards(new Date()).then(setQueue), []);
  useEffect(() => {
    reload();
  }, [reload]);

  const current = queue?.[0];
  const grade = useCallback(
    async (g: Grade) => {
      if (!current) return;
      await gradeCard(current.id, g);
      setRevealed(false);
      setDone((d) => d + 1);
      await reload();
    },
    [current, reload],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!current || (e.target as HTMLElement).closest("input,select,textarea")) return;
      if (!revealed && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed) {
        const g = GRADES.find((x) => x.key === e.key);
        if (g) grade(g.grade);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, revealed, grade]);

  const now = new Date();
  const preview = current ? previewDue(current.fsrs, now) : null;
  const mastered = allCards?.filter((c) => statusOf(c.fsrs) === "mastered").length ?? 0;
  const nextDue = allCards?.find((c) => c.fsrs.due > now)?.fsrs.due;

  return (
    <div className="mx-auto max-w-2xl space-y-10">
      <div className="grid grid-cols-3 gap-3 text-center">
        {[
          ["Đến hạn", queue?.length ?? "–"],
          ["Tổng số thẻ", allCards?.length ?? "–"],
          ["Đã thuộc", mastered],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-card py-3">
            <p className="text-2xl font-semibold tabular-nums">{value}</p>
            <p className="text-xs text-muted">{label}</p>
          </div>
        ))}
      </div>

      {queue === null ? null : current ? (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8" aria-live="polite">
          <div className="text-center">
            <p className="font-serif text-4xl font-semibold">{current.lemma}</p>
            {current.ipa && <p className="mt-1 text-muted">{current.ipa}</p>}
          </div>
          {current.contextSentence && (
            <p lang="en" className="mt-6 rounded-lg bg-[var(--peek)] px-4 py-3 font-serif leading-relaxed">
              <Highlighted sentence={current.contextSentence} words={[current.word, current.lemma, ...current.forms]} />
            </p>
          )}
          {revealed ? (
            <div className="mt-6 space-y-6">
              <div className="text-center">
                <p className="text-xl">{current.meaningVi ?? current.meaningEn}</p>
                {current.meaningVi && current.meaningEn && <p lang="en" className="mt-1 text-sm text-muted">{current.meaningEn}</p>}
                <p className="mt-1 text-xs text-muted">
                  {[current.pos, current.cefr].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {GRADES.map((g) => (
                  <button key={g.grade} onClick={() => grade(g.grade)} className={`rounded-xl border py-2.5 ${g.cls}`}>
                    <span className="block font-semibold">{g.label}</span>
                    <span className="block text-[11px] text-muted">{preview && formatInterval(now, preview[g.grade])}</span>
                  </button>
                ))}
              </div>
              <p className="hidden text-center text-xs text-muted sm:block">Phím tắt: 1 Quên · 2 Khó · 3 Tốt · 4 Dễ</p>
            </div>
          ) : (
            <button onClick={() => setRevealed(true)} className="mt-6 w-full rounded-xl bg-fg py-3 font-semibold text-bg">
              Hiện nghĩa <span className="hidden text-xs font-normal opacity-60 sm:inline">(Space)</span>
            </button>
          )}
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="text-lg font-semibold">{done ? `Xong ${done} thẻ hôm nay 🎉` : "Không có thẻ nào đến hạn"}</p>
          <p className="mt-1 text-sm text-muted">
            {nextDue ? `Thẻ tiếp theo đến hạn sau ${formatInterval(now, nextDue)}.` : "Chạm vào từ khi đọc sách và bấm “Học từ này” để tạo thẻ."}
          </p>
          <Link href="/" className="mt-4 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-fg">
            Đọc sách
          </Link>
        </section>
      )}

      {!!allCards?.length && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">Bộ từ của bạn</h2>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {allCards.map((c) => {
              const st = statusOf(c.fsrs);
              return (
                <li key={c.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className={`size-2 shrink-0 rounded-full ${st === "mastered" ? "bg-accent" : "bg-[var(--learning)]"}`} title={st === "mastered" ? "Đã thuộc" : "Đang học"} />
                  <span className="w-28 shrink-0 truncate font-medium">{c.lemma}</span>
                  <span className="min-w-0 flex-1 truncate text-muted">{cardMeaning(c)}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted">
                    {c.fsrs.due <= now ? "đến hạn" : formatInterval(now, c.fsrs.due)}
                  </span>
                  <button
                    onClick={() => confirm(`Xóa thẻ “${c.lemma}”?`) && deleteCard(c.id).then(reload)}
                    className="shrink-0 rounded px-1.5 text-muted hover:text-red-500"
                    aria-label={`Xóa thẻ ${c.lemma}`}
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
