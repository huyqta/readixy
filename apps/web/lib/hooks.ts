"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "./db";
import type { Theme } from "./settings";

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", cb);
      return () => mql.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Gắn theme lên <html> để cả nền trang & thanh cuộn đổi theo. */
export function useApplyTheme(theme: Theme) {
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
}

/** Số thẻ đến hạn, tự làm mới mỗi phút (thẻ "Quên" đến hạn lại sau vài phút). */
export function useDueCount(): number | undefined {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  return useLiveQuery(() => db.cards.where("fsrs.due").belowOrEqual(new Date(now)).count(), [now]);
}
