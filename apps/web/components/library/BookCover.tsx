import type { BookSummary } from "@readixy/content-schema";
import { primaryTitle, secondaryTitle } from "@/lib/display";

const PALETTES = [
  ["#2f6f5e", "#cfe6dc"],
  ["#7a3e2e", "#f1d9c9"],
  ["#2e4a7a", "#d4def0"],
  ["#5b3f78", "#e2d6ef"],
  ["#6b5a1f", "#efe5c2"],
  ["#1f5a6b", "#cde6ee"],
];

function hash(s: string): number {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** Bìa có ảnh thì dùng ảnh; chưa có thì sinh bìa chữ theo màu cố định từ book_id. */
export function BookCover({ book, compact = false }: { book: BookSummary; compact?: boolean }) {
  if (book.coverUrl) {
    return <img src={book.coverUrl} alt="" className="aspect-[2/3] w-full rounded-md object-cover shadow-sm" loading="lazy" />;
  }
  const [bg, fg] = PALETTES[hash(book.bookId) % PALETTES.length];
  if (compact) {
    // Bìa thu nhỏ: chỉ chữ cái đầu, tránh tràn chữ.
    return (
      <div className="flex aspect-[2/3] w-full items-center justify-center rounded font-serif text-xl font-semibold shadow-sm" style={{ background: bg, color: fg }} aria-hidden>
        {primaryTitle(book.title).charAt(0)}
      </div>
    );
  }
  return (
    <div
      className="flex aspect-[2/3] w-full flex-col justify-between rounded-md p-3 shadow-sm ring-1 ring-black/5"
      style={{ background: `linear-gradient(160deg, ${bg}, ${bg}dd)`, color: fg }}
      aria-hidden
    >
      <span className="text-[10px] uppercase tracking-[0.2em] opacity-70">{book.author}</span>
      <span className="font-serif text-lg font-semibold leading-tight">{primaryTitle(book.title)}</span>
      <span className="text-[10px] italic opacity-70">{secondaryTitle(book.title)}</span>
    </div>
  );
}
