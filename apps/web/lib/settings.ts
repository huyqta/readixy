import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Theme = "light" | "sepia" | "dark" | "amoled" | "green";
export type FontFamily = "literata" | "lora" | "merriweather" | "inter";
/** auto = song song trên màn hình rộng, Peek trên điện thoại */
export type ReadingMode = "auto" | "single" | "parallel" | "peek";

export interface ReaderSettings {
  theme: Theme;
  font: FontFamily;
  fontSize: number; // px
  lineHeight: number;
  /** độ rộng tối đa của cột chữ (ch) */
  maxWidth: number;
  mode: ReadingMode;
  /** ngôn ngữ hiển thị ở chế độ đơn ngữ */
  singleLang: "en" | "vi";
  /** tỉ lệ cột tiếng Anh ở chế độ song song, 20–80 (%) */
  parallelRatio: number;
  /** tô sáng từ đang học / đã thuộc */
  memoryHighlight: boolean;
}

export const DEFAULT_SETTINGS: ReaderSettings = {
  theme: "light",
  font: "literata",
  fontSize: 19,
  lineHeight: 1.7,
  maxWidth: 68,
  mode: "auto",
  singleLang: "en",
  parallelRatio: 50,
  memoryHighlight: true,
};

export const LIMITS = {
  fontSize: [14, 32],
  lineHeight: [1.2, 2.4],
  maxWidth: [40, 110],
  parallelRatio: [20, 80],
} as const;

type NumericKey = keyof typeof LIMITS;
const clamp = (k: NumericKey, v: number) => Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], v));

/** Cài đặt hiệu lực = mặc định ← cài đặt chung ← ghi đè riêng của sách (nếu có). */
export function resolveEffectiveSettings(
  global: Partial<ReaderSettings>,
  bookOverride?: Partial<ReaderSettings>,
): ReaderSettings {
  const merged = { ...DEFAULT_SETTINGS, ...global, ...bookOverride };
  for (const k of Object.keys(LIMITS) as NumericKey[]) merged[k] = clamp(k, Number(merged[k]));
  return merged;
}

interface SettingsState {
  global: Partial<ReaderSettings>;
  perBook: Record<string, Partial<ReaderSettings>>;
  /** Ghi vào cài đặt riêng của sách nếu sách đó đang bật "chỉ áp dụng cho sách này", ngược lại ghi cài đặt chung. */
  update(bookId: string | undefined, patch: Partial<ReaderSettings>): void;
  setBookOverride(bookId: string, enabled: boolean): void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      global: {},
      perBook: {},
      update: (bookId, patch) =>
        set((s) =>
          bookId && s.perBook[bookId]
            ? { perBook: { ...s.perBook, [bookId]: { ...s.perBook[bookId], ...patch } } }
            : { global: { ...s.global, ...patch } },
        ),
      setBookOverride: (bookId, enabled) =>
        set((s) => {
          const perBook = { ...s.perBook };
          if (enabled) perBook[bookId] = { ...resolveEffectiveSettings(s.global) };
          else delete perBook[bookId];
          return { perBook };
        }),
    }),
    { name: "readixy-settings", version: 1 },
  ),
);

export function useEffectiveSettings(bookId?: string): ReaderSettings & { hasBookOverride: boolean } {
  const global = useSettings((s) => s.global);
  const override = useSettings((s) => (bookId ? s.perBook[bookId] : undefined));
  return { ...resolveEffectiveSettings(global, override), hasBookOverride: Boolean(override) };
}
