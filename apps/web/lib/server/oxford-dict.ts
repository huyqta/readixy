import { CEFR_LEVELS, type CefrLevel, type DictEntry } from "@readixy/content-schema";

/**
 * Map bảng D1 `vocabulary_oxford` (mỗi hàng = 1 từ + 1 từ loại) → DictEntry của Readixy.
 * ⚠️ Cấu trúc bên trong definition_json / mw_learner_definition_json CHƯA được xác nhận:
 * extractDefinitions() chấp nhận nhiều dạng phổ biến; cần đối chiếu với 1 hàng dữ liệu thật.
 */
export interface OxfordRow {
  word: string;
  pos?: string | null;
  level?: string | null;
  ipa?: string | null;
  example?: string | null;
  definition_json?: string | null;
  mw_learner_definition_json?: string | null;
}

const DEF_KEYS = /^(definition|def|shortdef|text|meaning|gloss)$/i;
const MAX_SENSES_PER_POS = 3;

/** Bỏ markup của Merriam-Webster: {bc}, {it}…{/it}, {sx|word||}, {a_link|word}… */
export function stripMwMarkup(s: string): string {
  return s
    .replace(/\{bc\}/g, "")
    .replace(/\{(?:sx|a_link|d_link|i_link|et_link|mat|dxt)\|([^|}]*)[^}]*\}/g, "$1")
    .replace(/\{\/?[a-z_]+\}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Lấy tối đa `max` câu định nghĩa từ JSON không rõ cấu trúc. */
export function extractDefinitions(raw: unknown, max = MAX_SENSES_PER_POS): string[] {
  const out: string[] = [];
  const add = (s: string) => {
    const t = stripMwMarkup(s);
    if (t && !out.includes(t) && out.length < max) out.push(t);
  };
  const walk = (v: unknown, underDefKey: boolean, depth: number): void => {
    if (out.length >= max || depth > 8 || v == null) return;
    if (typeof v === "string") {
      if (underDefKey) add(v);
      return;
    }
    if (Array.isArray(v)) return v.forEach((x) => walk(x, underDefKey, depth + 1));
    if (typeof v === "object") {
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) walk(x, DEF_KEYS.test(k), depth + 1);
    }
  };
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return raw.trim() ? [stripMwMarkup(raw)] : [];
    }
  }
  // Mảng chuỗi ở cấp ngoài cùng = danh sách định nghĩa
  if (Array.isArray(value) && value.every((x) => typeof x === "string")) value.forEach((x) => add(x as string));
  else walk(value, false, 0);
  return out;
}

const toCefr = (level?: string | null): CefrLevel | undefined => {
  const l = level?.trim().toUpperCase();
  return CEFR_LEVELS.includes(l as CefrLevel) ? (l as CefrLevel) : undefined;
};

const CEFR_ORDER = Object.fromEntries(CEFR_LEVELS.map((l, i) => [l, i]));

/** Gộp các hàng cùng một từ (nhiều từ loại) thành 1 mục từ điển; null nếu không có định nghĩa nào. */
export function rowsToEntry(rows: OxfordRow[]): DictEntry | null {
  if (!rows.length) return null;
  const senses: DictEntry["senses"] = [];
  for (const r of rows) {
    const pos = r.pos?.trim() || undefined;
    let defs = extractDefinitions(r.definition_json);
    if (!defs.length) defs = extractDefinitions(r.mw_learner_definition_json);
    defs.forEach((en, i) => senses.push({ pos, en, example: i === 0 ? (r.example ?? undefined) : undefined }));
  }
  if (!senses.length) return null;
  const levels = rows.map((r) => toCefr(r.level)).filter((l): l is CefrLevel => !!l);
  return {
    headword: rows[0].word.toLowerCase().trim(),
    // cấp thấp nhất trong các từ loại = cấp người học gặp từ này sớm nhất
    cefr: levels.sort((a, b) => CEFR_ORDER[a] - CEFR_ORDER[b])[0],
    pos: [...new Set(rows.map((r) => r.pos?.trim()).filter((p): p is string => !!p))],
    ipa: { uk: rows.find((r) => r.ipa)?.ipa ?? undefined },
    forms: [],
    senses,
    source: "oxford",
  };
}

/** Gom hàng theo từ (giữ thứ tự) — dùng khi dựng bundle từ một truy vấn nhiều hàng. */
export function groupRows(rows: OxfordRow[]): DictEntry[] {
  const byWord = new Map<string, OxfordRow[]>();
  for (const r of rows) {
    const k = r.word.toLowerCase().trim();
    byWord.set(k, [...(byWord.get(k) ?? []), r]);
  }
  return [...byWord.values()].map(rowsToEntry).filter((e): e is DictEntry => e !== null);
}
