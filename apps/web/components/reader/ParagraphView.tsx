"use client";
import { memo, useMemo, useState } from "react";
import type { Paragraph } from "@readixy/content-schema";
import { tokenize } from "@/lib/text";
import { markFor, type VocabMark } from "@/lib/vocab";

export type EffectiveMode = "single" | "parallel" | "peek";

interface Props {
  paragraph: Paragraph;
  mode: EffectiveMode;
  singleLang: "en" | "vi";
  /** null = tắt Memory Highlight */
  vocab: Map<string, VocabMark> | null;
  wide: boolean;
  parallelRatio: number;
}

/** Văn bản tiếng Anh: mỗi từ là một span có thể chạm (data-w = từ, data-o = offset trong đoạn). */
const EnglishText = memo(function EnglishText({ text, vocab }: { text: string; vocab: Map<string, VocabMark> | null }) {
  const tokens = useMemo(() => tokenize(text), [text]);
  return (
    <>
      {tokens.map((t) => {
        if (!t.isWord) return t.text;
        const mark = vocab ? markFor(vocab, t.text) : undefined;
        return (
          <span
            key={t.start}
            data-w={t.text}
            data-o={t.start}
            className={mark ? (mark.status === "mastered" ? "w-mastered" : "w-learning") : undefined}
            data-gloss={mark?.status === "learning" ? mark.gloss : undefined}
          >
            {t.text}
          </span>
        );
      })}
    </>
  );
});

function Block({ type, lang, children, className = "" }: { type: Paragraph["type"]; lang: "en" | "vi"; children: React.ReactNode; className?: string }) {
  const base = `${lang === "en" ? "reader-en" : "reader-vi"} ${className}`;
  if (type === "heading") return <h2 lang={lang} className={`${base} text-[1.25em] font-semibold`}>{children}</h2>;
  if (type === "quote") return <blockquote lang={lang} className={`${base} border-l-2 border-border pl-4 italic`}>{children}</blockquote>;
  if (type === "note") return <p lang={lang} className={`${base} text-[0.85em] text-muted`}>{children}</p>;
  if (type === "poem") return <p lang={lang} className={`${base} whitespace-pre-line pl-6`}>{children}</p>;
  return <p lang={lang} className={base}>{children}</p>;
}

export const ParagraphView = memo(function ParagraphView({ paragraph: p, mode, singleLang, vocab, wide, parallelRatio }: Props) {
  const [peekOpen, setPeekOpen] = useState(false);

  if (p.type === "separator") {
    return (
      <div data-pid={p.id} className="py-4 text-center tracking-[1em] text-muted" aria-hidden>
        * * *
      </div>
    );
  }
  // Sách chỉ có bản dịch: không có gì để tra / song song → hiển thị tiếng Việt.
  if (p.en === undefined) {
    return (
      <div data-pid={p.id} className="scroll-mt-20">
        <Block type={p.type} lang="vi">{p.vi}</Block>
      </div>
    );
  }

  const en = <EnglishText text={p.en} vocab={vocab} />;
  const hasVi = Boolean(p.vi);

  if (mode === "single") {
    return (
      <div data-pid={p.id} className="scroll-mt-20">
        {singleLang === "vi" && hasVi ? <Block type={p.type} lang="vi">{p.vi}</Block> : <Block type={p.type} lang="en">{en}</Block>}
      </div>
    );
  }

  if (mode === "parallel") {
    // Hai cột nằm chung một hàng theo paragraph_id → luôn thẳng hàng, không cần đồng bộ cuộn bằng JS.
    return (
      <div
        data-pid={p.id}
        className={`scroll-mt-20 ${wide ? "grid gap-8" : "space-y-2"}`}
        style={wide ? { gridTemplateColumns: `${parallelRatio}fr ${100 - parallelRatio}fr` } : undefined}
      >
        <Block type={p.type} lang="en">{en}</Block>
        {hasVi && (
          <Block type={p.type} lang="vi" className={wide ? "text-muted" : "border-l-2 border-accent/40 pl-3 text-[0.92em] text-muted"}>
            {p.vi}
          </Block>
        )}
      </div>
    );
  }

  // Peek: chạm vào từ = tra nghĩa; nút "VI" ở lề = hiện/ẩn bản dịch của đoạn.
  return (
    <div data-pid={p.id} className="group relative scroll-mt-20 pr-9">
      <Block type={p.type} lang="en">{en}</Block>
      {hasVi && (
        <>
          <button
            type="button"
            onClick={() => setPeekOpen((o) => !o)}
            aria-expanded={peekOpen}
            aria-label={peekOpen ? "Ẩn bản dịch" : "Xem bản dịch"}
            className={`absolute right-0 top-1 rounded-md px-1.5 py-0.5 font-sans text-[11px] font-semibold tracking-wide transition-colors ${
              peekOpen ? "bg-accent text-accent-fg" : "bg-border/60 text-muted hover:text-fg"
            }`}
          >
            VI
          </button>
          {peekOpen && (
            <div className="peek-in mt-2 rounded-lg bg-[var(--peek)] px-3 py-2">
              <Block type={p.type} lang="vi" className="text-[0.92em] text-muted">{p.vi}</Block>
            </div>
          )}
        </>
      )}
    </div>
  );
});
