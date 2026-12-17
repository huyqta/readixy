import { dictBundleSchema, type DictEntry } from "@readixy/content-schema";
import { apiFetch } from "./api";
import { db } from "./db";
import { lemmaCandidates, lemmatizerReady } from "./lemmatize";

const VERSION_KEY = "dictVersion";
let loading: Promise<void> | null = null;

/** Tải bộ từ điển vào IndexedDB một lần (và khi server đổi version). */
export function ensureDictionary(fetchImpl: (url: string) => Promise<Response> = apiFetch): Promise<void> {
  loading ??= (async () => {
    const res = await fetchImpl("/api/dict/bundle");
    if (!res.ok) throw new Error(`Không tải được từ điển (${res.status})`);
    const bundle = dictBundleSchema.parse(await res.json());
    const current = await db.meta.get(VERSION_KEY);
    if (current?.value === bundle.version) return;
    await db.transaction("rw", db.dictionary, db.meta, async () => {
      await db.dictionary.clear();
      await db.dictionary.bulkPut(bundle.entries);
      await db.meta.put({ key: VERSION_KEY, value: bundle.version });
    });
  })().catch((e) => {
    loading = null; // cho phép thử lại lần sau
    throw e;
  });
  return loading;
}

/** Tra local: thử từng dạng gốc, khớp headword trước rồi tới biến thể (forms). */
export async function lookupLocal(word: string): Promise<DictEntry | null> {
  await lemmatizerReady;
  for (const cand of lemmaCandidates(word)) {
    const hit = (await db.dictionary.get(cand)) ?? (await db.dictionary.where("forms").equals(cand).first());
    if (hit) return hit;
  }
  return null;
}

/** Local trước (~0 ms); nếu chưa có bộ từ điển local hoặc không thấy thì hỏi server. */
export async function lookup(word: string): Promise<DictEntry | null> {
  const local = await lookupLocal(word);
  if (local) return local;
  if (await db.meta.get(VERSION_KEY)) return null; // đã có đủ bộ từ điển mà vẫn không thấy
  for (const cand of lemmaCandidates(word)) {
    const res = await apiFetch(`/api/dict/lookup?w=${encodeURIComponent(cand)}`).catch(() => null);
    if (res?.ok) return (await res.json()) as DictEntry;
  }
  return null;
}
