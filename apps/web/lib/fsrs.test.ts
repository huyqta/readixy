import { describe, expect, it } from "vitest";
import { formatInterval, newSchedule, previewDue, Rating, review, State, statusOf } from "./fsrs";

const now = new Date("2026-12-14T08:00:00Z");

describe("fsrs wrapper", () => {
  it("thẻ mới đến hạn ngay và ở trạng thái learning", () => {
    const c = newSchedule(now);
    expect(c.state).toBe(State.New);
    expect(c.due.getTime()).toBeLessThanOrEqual(now.getTime());
    expect(statusOf(c)).toBe("learning");
  });

  it("Dễ hẹn lâu hơn Tốt, Tốt lâu hơn Quên", () => {
    const p = previewDue(newSchedule(now), now);
    expect(p[Rating.Easy].getTime()).toBeGreaterThan(p[Rating.Good].getTime());
    expect(p[Rating.Good].getTime()).toBeGreaterThan(p[Rating.Again].getTime());
  });

  it("ôn đều 'Dễ' nhiều lần → đạt ngưỡng mastered", () => {
    let card = newSchedule(now);
    let t = now;
    for (let i = 0; i < 6 && statusOf(card) !== "mastered"; i++) {
      card = review(card, Rating.Easy, t).card;
      t = card.due;
    }
    expect(statusOf(card)).toBe("mastered");
  });

  it("formatInterval", () => {
    const at = (m: number) => new Date(now.getTime() + m * 60000);
    expect(formatInterval(now, at(10))).toBe("10 phút");
    expect(formatInterval(now, at(180))).toBe("3 giờ");
    expect(formatInterval(now, at(60 * 24 * 4))).toBe("4 ngày");
    expect(formatInterval(now, at(60 * 24 * 45))).toBe("1,5 tháng");
  });
});
