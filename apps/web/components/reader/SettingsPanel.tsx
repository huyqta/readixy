"use client";
import { FONT_STACKS } from "@/lib/fonts";
import { LIMITS, useSettings, type FontFamily, type ReaderSettings, type ReadingMode, type Theme } from "@/lib/settings";

const THEMES: { id: Theme; label: string; bg: string; fg: string }[] = [
  { id: "light", label: "Sáng", bg: "#faf8f3", fg: "#1f1d1a" },
  { id: "sepia", label: "Giấy cũ", bg: "#f4ecd8", fg: "#3b2f1e" },
  { id: "green", label: "Xanh dịu", bg: "#e4efe0", fg: "#1f2d1c" },
  { id: "dark", label: "Tối", bg: "#1c1e21", fg: "#e4e1da" },
  { id: "amoled", label: "AMOLED", bg: "#000000", fg: "#d6d3cc" },
];

export const MODES: { id: ReadingMode; label: string }[] = [
  { id: "auto", label: "Tự động" },
  { id: "parallel", label: "Song song" },
  { id: "peek", label: "Chạm xem dịch" },
  { id: "single", label: "Đơn ngữ" },
];

interface Props {
  bookId: string;
  settings: ReaderSettings & { hasBookOverride: boolean };
  /** false = sách chỉ có 1 ngôn ngữ → ẩn phần chế độ đọc & Memory Highlight */
  bilingual?: boolean;
}

export function SettingsPanel({ bookId, settings: s, bilingual = true }: Props) {
  const update = useSettings((st) => st.update);
  const setBookOverride = useSettings((st) => st.setBookOverride);
  const set = (patch: Partial<ReaderSettings>) => update(bookId, patch);

  const slider = (key: keyof typeof LIMITS, label: string, step: number, fmt: (v: number) => string) => (
    <label className="block space-y-1">
      <span className="flex justify-between text-xs text-muted">
        {label}
        <span className="tabular-nums text-fg">{fmt(s[key])}</span>
      </span>
      <input
        type="range"
        min={LIMITS[key][0]}
        max={LIMITS[key][1]}
        step={step}
        value={s[key]}
        onChange={(e) => set({ [key]: Number(e.target.value) })}
        className="w-full accent-[var(--accent)]"
      />
    </label>
  );

  return (
    <div className="space-y-5 text-sm">
      {bilingual && <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Chế độ đọc</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => set({ mode: m.id })}
              className={`rounded-lg border px-2 py-1.5 ${s.mode === m.id ? "border-accent bg-accent text-accent-fg" : "border-border hover:bg-border/40"}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        {s.mode === "single" && (
          <div className="flex gap-1.5">
            {(["en", "vi"] as const).map((l) => (
              <button
                key={l}
                onClick={() => set({ singleLang: l })}
                className={`flex-1 rounded-lg border px-2 py-1 ${s.singleLang === l ? "border-fg bg-fg text-bg" : "border-border"}`}
              >
                {l === "en" ? "Tiếng Anh" : "Tiếng Việt"}
              </button>
            ))}
          </div>
        )}
        {s.mode !== "single" && s.mode !== "peek" && slider("parallelRatio", "Tỉ lệ cột tiếng Anh (màn hình rộng)", 5, (v) => `${v}%`)}
      </section>}

      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Giao diện</h3>
        <div className="flex gap-2">
          {THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => set({ theme: t.id })}
              title={t.label}
              aria-label={`Theme ${t.label}`}
              aria-pressed={s.theme === t.id}
              className={`size-9 rounded-full border-2 text-xs font-semibold ${s.theme === t.id ? "border-accent" : "border-border"}`}
              style={{ background: t.bg, color: t.fg }}
            >
              Aa
            </button>
          ))}
        </div>
        <select
          value={s.font}
          onChange={(e) => set({ font: e.target.value as FontFamily })}
          className="w-full rounded-lg border border-border bg-card px-2 py-1.5"
          aria-label="Font chữ"
        >
          {Object.entries(FONT_STACKS).map(([id, f]) => (
            <option key={id} value={id}>{f.label}</option>
          ))}
        </select>
        {slider("fontSize", "Cỡ chữ", 1, (v) => `${v}px`)}
        {slider("lineHeight", "Giãn dòng", 0.1, (v) => v.toFixed(1))}
        {slider("maxWidth", "Độ rộng cột chữ", 2, (v) => `${v}`)}
      </section>

      <section className="space-y-2">
        {bilingual && <label className="flex items-center justify-between gap-3">
          <span>
            Memory Highlight
            <span className="block text-xs text-muted">Gạch chân từ đang học, tô xanh từ đã thuộc</span>
          </span>
          <input type="checkbox" checked={s.memoryHighlight} onChange={(e) => set({ memoryHighlight: e.target.checked })} className="size-4 accent-[var(--accent)]" />
        </label>}
        <label className={`flex items-center justify-between gap-3 ${bilingual ? "border-t border-border pt-3" : ""}`}>
          <span>
            Chỉ áp dụng cho sách này
            <span className="block text-xs text-muted">Thay đổi sẽ không ảnh hưởng sách khác</span>
          </span>
          <input type="checkbox" checked={s.hasBookOverride} onChange={(e) => setBookOverride(bookId, e.target.checked)} className="size-4 accent-[var(--accent)]" />
        </label>
      </section>
    </div>
  );
}
