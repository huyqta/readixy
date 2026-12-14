import { createEmptyCard, fsrs, Rating, State, type Card, type Grade, type ReviewLog } from "ts-fsrs";

export { Rating, State };
export type { Card as FsrsCard, Grade, ReviewLog };

const scheduler = fsrs({ enable_fuzz: true });

/** Ngưỡng coi một từ là "đã thuộc" (Memory Highlight xanh). FSRS không có trạng thái này sẵn. */
export const MASTERED_STABILITY_DAYS = 21;

export type VocabStatus = "learning" | "mastered";

export const newSchedule = (now = new Date()): Card => createEmptyCard(now);

export function review(card: Card, grade: Grade, now = new Date()): { card: Card; log: ReviewLog } {
  return scheduler.next(card, now, grade);
}

/** Ngày đến hạn tiếp theo cho cả 4 lựa chọn — để hiện "10 phút / 1 ngày…" trên nút. */
export function previewDue(card: Card, now = new Date()): Record<Grade, Date> {
  const p = scheduler.repeat(card, now);
  return {
    [Rating.Again]: p[Rating.Again].card.due,
    [Rating.Hard]: p[Rating.Hard].card.due,
    [Rating.Good]: p[Rating.Good].card.due,
    [Rating.Easy]: p[Rating.Easy].card.due,
  } as Record<Grade, Date>;
}

export function statusOf(card: Pick<Card, "state" | "stability">): VocabStatus {
  return card.state === State.Review && card.stability >= MASTERED_STABILITY_DAYS ? "mastered" : "learning";
}

/** "5 phút", "3 giờ", "2 ngày", "1,5 tháng" */
export function formatInterval(from: Date, to: Date): string {
  const min = Math.max(1, Math.round((to.getTime() - from.getTime()) / 60000));
  if (min < 60) return `${min} phút`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} giờ`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} ngày`;
  const mo = d / 30;
  return mo < 12 ? `${mo.toFixed(mo < 10 ? 1 : 0).replace(".", ",").replace(",0", "")} tháng` : `${(d / 365).toFixed(1).replace(".", ",")} năm`;
}
