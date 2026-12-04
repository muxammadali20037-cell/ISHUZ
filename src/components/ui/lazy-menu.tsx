"use client";

import { Suspense, lazy, useState, type ComponentType } from "react";

type WithOpen<P> = P & { defaultOpen?: boolean };
export type LazyTriggerProps = { onActivate: () => void; onIntent: () => void };

/**
 * Kam ochiladigan ochiluvchi menyu (Radix: menyu, joylashtirish, fokus — ~50 KB) har sahifa bilan yuklanmasin
 * (2026-12-03, tezlik). Avval aynan shunday ko'rinadigan oddiy tugma (`Trigger`) turadi. Kursor ustiga kelganda, fokusda
 * yoki barmoq tekkanda (`onIntent`) menyu kodi yuklana boshlaydi, bosilganda (`onActivate`) — haqiqiy menyu ochiq holda
 * qo'yiladi. Fonda oldindan yuklanmaydi: aylantirish paytida ortiqcha ish bo'lmasin.
 */
export function lazyMenu<P extends object>(load: () => Promise<ComponentType<WithOpen<P>>>, Trigger: ComponentType<P & LazyTriggerProps>): ComponentType<P> {
  let pending: Promise<{ default: ComponentType<WithOpen<P>> }> | null = null;
  const loadModule = () => (pending ??= load().then((C) => ({ default: C })));
  const Real = lazy(loadModule);
  const intent = () => void loadModule().catch(() => {});

  function LazyMenu(props: P) {
    const [open, setOpen] = useState(false);
    const trigger = <Trigger {...props} onActivate={() => setOpen(true)} onIntent={intent} />;
    if (!open) return trigger;
    return (
      <Suspense fallback={trigger}>
        <Real {...props} defaultOpen />
      </Suspense>
    );
  }
  return LazyMenu;
}
