"use client";
import { useCallback, useEffect, useState } from "react";
import { db, type ProgressRow, type VocabCard } from "./db";
import type { BookShelf, UserBookEntry } from "./library-types";

export interface ClientUser {
  id: string;
  email: string;
  name?: string;
  avatarUrl?: string;
}

let cachedUser: ClientUser | null | undefined;
let userPromise: Promise<ClientUser | null> | null = null;
let syncedUserId: string | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

export async function fetchCurrentUser(force = false): Promise<ClientUser | null> {
  if (!force && cachedUser !== undefined) return cachedUser;
  if (!force && userPromise) return userPromise;
  userPromise = fetch("/api/auth/me", { credentials: "same-origin" })
    .then((r) => (r.ok ? (r.json() as Promise<{ user: ClientUser | null }>) : { user: null }))
    .then((d) => {
      cachedUser = d.user;
      userPromise = null;
      notify();
      return d.user;
    })
    .catch(() => {
      cachedUser = null;
      userPromise = null;
      return null;
    });
  return userPromise;
}

export async function logoutUser(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
  cachedUser = null;
  syncedUserId = null;
  notify();
}

export async function syncWithServer(): Promise<boolean> {
  const [progress, vocab] = await Promise.all([db.progress.toArray(), db.cards.toArray()]);
  const res = await fetch("/api/sync", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ progress, vocab }),
  });
  if (!res.ok) return false;
  const data = (await res.json()) as { progress?: ProgressRow[]; vocab?: VocabCard[] };

  if (data.progress?.length) {
    const localMap = new Map(progress.map((p) => [p.bookId, p]));
    const toPut = data.progress.filter((p) => p.updatedAt > (localMap.get(p.bookId)?.updatedAt ?? -1));
    if (toPut.length) await db.progress.bulkPut(toPut);
  }
  if (data.vocab?.length) {
    const localMap = new Map(vocab.map((v) => [v.id, v]));
    const toPut = data.vocab.filter((v) => v.updatedAt > (localMap.get(v.id)?.updatedAt ?? -1));
    if (toPut.length) await db.cards.bulkPut(toPut);
  }
  return true;
}

export function useAuthUser() {
  const [user, setUser] = useState<ClientUser | null | undefined>(cachedUser);

  useEffect(() => {
    const onUpdate = () => setUser(cachedUser);
    listeners.add(onUpdate);
    void fetchCurrentUser().then((u) => {
      setUser(u);
      if (u && syncedUserId !== u.id) {
        syncedUserId = u.id;
        void syncWithServer();
      }
    });
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  return user;
}

export function usePersonalLibrary(enabled: boolean) {
  const [items, setItems] = useState<UserBookEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!enabled) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/library", { credentials: "same-origin" });
      if (res.ok) {
        const data = (await res.json()) as { items: UserBookEntry[] };
        setItems(data.items);
      }
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const upsertBook = useCallback(async (bookId: string, patch: { shelf?: BookShelf; isFavorite?: boolean }) => {
    const res = await fetch("/api/library", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "upsert", bookId, ...patch }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { item?: UserBookEntry };
    if (data.item) {
      setItems((prev) => [data.item!, ...prev.filter((x) => x.bookId !== bookId)]);
    }
  }, []);

  const removeBook = useCallback(async (bookId: string) => {
    const res = await fetch("/api/library", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "remove", bookId }),
    });
    if (res.ok) setItems((prev) => prev.filter((x) => x.bookId !== bookId));
  }, []);

  const byId = new Map(items.map((x) => [x.bookId, x]));
  return { items, byId, loading, reload, upsertBook, removeBook };
}
