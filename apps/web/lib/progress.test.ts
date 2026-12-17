import { describe, expect, it } from "vitest";
import { computePercent } from "./progress";

describe("computePercent", () => {
  it("đầu sách 0%, đoạn cuối chương cuối 100%", () => {
    expect(computePercent(0, 4, 0, 10)).toBe(0);
    expect(computePercent(3, 4, 9, 10)).toBe(100);
  });
  it("giữa chương 2/4", () => {
    expect(computePercent(1, 4, 5, 11)).toBeCloseTo(37.5);
  });
});
