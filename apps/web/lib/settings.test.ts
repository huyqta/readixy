import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, resolveEffectiveSettings } from "./settings";

describe("resolveEffectiveSettings", () => {
  it("ghi đè theo thứ tự mặc định ← chung ← riêng sách", () => {
    const s = resolveEffectiveSettings({ theme: "dark", fontSize: 20 }, { fontSize: 24 });
    expect(s.theme).toBe("dark");
    expect(s.fontSize).toBe(24);
    expect(s.font).toBe(DEFAULT_SETTINGS.font);
  });
  it("kẹp giá trị số vào giới hạn", () => {
    const s = resolveEffectiveSettings({ fontSize: 99, parallelRatio: 5 });
    expect(s.fontSize).toBe(32);
    expect(s.parallelRatio).toBe(20);
  });
});
