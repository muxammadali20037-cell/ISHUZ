"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * «Fikr» tugmasi qaysi sahifalarda chiqadi: AppFrame (oddiy sahifa ham, yuklanish skeleti ham) shu belgini qo'yadi.
 * Tugmaning o'zi ildizda (providers) — sahifa almashganda o'chib-yonmaydi (ega, 2026-12-03: "siljishi qattiq").
 * Admin panel, kirish oqimi kabi AppFrame'siz sahifalarda belgi yo'q — tugma ham yo'q.
 */
let anchors = 0;
let visible = false;
let offTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

export function FeedbackAnchor() {
  useEffect(() => {
    anchors += 1;
    clearTimeout(offTimer);
    if (!visible) {
      visible = true;
      emit();
    }
    return () => {
      anchors -= 1;
      // sahifa → skelet → sahifa almashinuvida belgi bir lahza 0 bo'lishi mumkin: darhol o'chirmaymiz (tugma o'chib-yonmasin)
      if (anchors === 0) {
        clearTimeout(offTimer);
        offTimer = setTimeout(() => {
          if (anchors === 0 && visible) {
            visible = false;
            emit();
          }
        }, 400);
      }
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
    () => visible,
    () => false,
  );
}
