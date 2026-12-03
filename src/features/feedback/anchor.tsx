"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * «Fikr» tugmasi qaysi sahifalarda chiqadi: AppFrame (oddiy sahifa ham, yuklanish skeleti ham) shu belgini qo'yadi.
 * Tugmaning o'zi ildizda (providers) — sahifa almashganda o'chib-yonmaydi (ega, 2026-12-03: "siljishi qattiq").
 * Admin panel, kirish oqimi kabi AppFrame'siz sahifalarda belgi yo'q — tugma ham yo'q.
 */
let anchors = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

export function FeedbackAnchor() {
  useEffect(() => {
    anchors += 1;
    emit();
    return () => {
      anchors -= 1;
      emit();
    };
  }, []);
  return null;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useFeedbackAllowed(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => anchors > 0,
    () => false,
  );
}
