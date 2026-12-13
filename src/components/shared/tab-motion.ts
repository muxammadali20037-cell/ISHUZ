"use client";

import { useEffect, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { appTabs } from "./nav-items";

/*
 * Pastki menyu bo'limlari orasida silliq o'tish (ega, 2026-12-13, YouTube videosi: "pastdagi menyularga o'tish ham xuddi
 * shunaqa silliq bo'lsin"). Bo'limlar tartibi — Bosh sahifa · Qidiruv · E'lonlarim · Profil:
 *  - o'ngdagi bo'limga — sahifa chapga suriladi, yangisi o'ngdan kiradi (tab-forward); chapdagisiga — teskarisi (tab-back);
 *  - barmoq bilan chapga/o'ngga surish — qo'shni bo'limga o'tish; surish paytida sahifa barmoqqa ergashadi.
 * Animatsiya — brauzerning View Transitions'i (React <ViewTransition>, AppFrame va globals.css). Qo'llamaydigan brauzerda —
 * oddiy o'tish; harakatni kamaytirish yoqilgan bo'lsa — animatsiyasiz.
 */
export type TabTransition = "tab-forward" | "tab-back";

/** Ochiq bo'lim tartib raqami (bo'limdan tashqari sahifa — -1) */
export function tabIndexOf(path: string, find: string | null): number {
  return appTabs().findIndex((t) => t.match(path, find));
}

/** from → to yo'nalishi; bir xil bo'lim yoki bo'limdan tashqaridan — yo'q (oddiy o'tish) */
export function tabTransition(from: number, to: number): TabTransition[] | undefined {
  if (from < 0 || to < 0 || from === to) return undefined;
  return [to > from ? "tab-forward" : "tab-back"];
}

/*
 * Bo'limlararo o'tish boshlandi — yangi sahifa kontenti AppFrame'dagi odatiy "so'nib paydo bo'lish"ni (.route-in) qilmaydi:
 * uni surilish animatsiyasi almashtiradi (ikkalasi birga — ortiqcha).
 */
let tabNav = false;
export function markTabNav(): void {
  tabNav = true;
}
export function isTabNav(): boolean {
  return tabNav;
}
export function clearTabNav(): void {
  tabNav = false;
}

/** Surish ishlamaydigan joylar: yozish maydonlari, yonga suriladigan qatorlar, xarita, ochiq oyna (dialog) */
function blocksSwipe(target: EventTarget | null, root: HTMLElement): boolean {
  if (document.querySelector("[role='dialog'][data-state='open'], [role='dialog'][open], dialog[open]")) return true;
  for (let el = target instanceof Element ? target : null; el && el !== root; el = el.parentElement) {
    if (el.matches("input, textarea, select, [contenteditable='true'], [data-no-swipe], iframe, .leaflet-container, [data-map]")) return true;
    if (el instanceof HTMLElement && el.scrollWidth > el.clientWidth + 2) {
      const ox = getComputedStyle(el).overflowX;
      if (ox === "auto" || ox === "scroll") return true;
    }
  }
  return false;
}

const EDGE = 24; // ekran chetlari — Android "orqaga" imosi uchun
const DRAG_MAX = 72; // barmoqqa ergashish (px), undan ortig'i — qarshilik
const LOCK = 10; // yo'nalish shuncha px dan keyin aniqlanadi

/**
 * Telefonda: <main> ustida chapga/o'ngga surish — qo'shni bo'lim. Faqat pastki menyu ko'rinadigan sahifalarda
 * (`enabled`) va bo'lim ichida (masalan, e'lon sahifasida emas — u yerda surish orqaga/oldinga bilan adashadi).
 */
export function useTabSwipe(ref: RefObject<HTMLElement | null>, enabled: boolean): void {
  const router = useRouter();
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    const mobile = window.matchMedia("(max-width: 767px)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let sx = 0, sy = 0, st = 0, dx = 0;
    let mode: "idle" | "pending" | "x" | "y" = "idle";
    let from = -1;

    const reset = (animate: boolean) => {
      el.style.transition = animate ? "transform 200ms cubic-bezier(.32,.72,0,1)" : "";
      el.style.transform = "";
      if (animate) window.setTimeout(() => (el.style.transition = ""), 220);
    };

    const onStart = (e: TouchEvent) => {
      mode = "idle";
      if (!mobile.matches || e.touches.length !== 1) return;
      const t = e.touches[0]!;
      if (t.clientX < EDGE || t.clientX > window.innerWidth - EDGE) return;
      from = tabIndexOf(location.pathname, new URLSearchParams(location.search).get("mode"));
      if (from < 0 || blocksSwipe(e.target, el)) return;
      sx = t.clientX;
      sy = t.clientY;
      st = performance.now();
      dx = 0;
      mode = "pending";
    };

    const onMove = (e: TouchEvent) => {
      if (mode === "idle" || mode === "y") return;
      const t = e.touches[0]!;
      const mx = t.clientX - sx, my = t.clientY - sy;
      if (mode === "pending") {
        if (Math.abs(mx) < LOCK && Math.abs(my) < LOCK) return;
        mode = Math.abs(mx) > Math.abs(my) * 1.4 ? "x" : "y";
        if (mode === "y") return;
      }
      dx = mx;
      if (reduce.matches) return;
      const tabs = appTabs().length;
      // birinchi bo'limda o'ngga, oxirgisida chapga — "rezina" (kuchli qarshilik)
      const edge = (dx > 0 && from === 0) || (dx < 0 && from === tabs - 1);
      const k = edge ? 0.12 : 0.35;
      const off = Math.max(-DRAG_MAX, Math.min(DRAG_MAX, dx * k));
      el.style.transition = "";
      el.style.transform = `translateX(${off}px)`;
    };

    const onCancel = () => {
      if (mode === "x") reset(true);
      mode = "idle";
    };

    const onEnd = () => {
      if (mode !== "x") {
        mode = "idle";
        return;
      }
      mode = "idle";
      const tabs = appTabs();
      const v = Math.abs(dx) / Math.max(1, performance.now() - st); // px/ms
      const far = Math.abs(dx) > window.innerWidth * 0.25 || (Math.abs(dx) > 50 && v > 0.4);
      const to = dx < 0 ? from + 1 : from - 1;
      if (!far || to < 0 || to >= tabs.length) return reset(true);
      markTabNav();
      // sahifa barmoq qoldirgan joyidan surilib chiqadi (eski sahifa surati shu holatda olinadi); yangi sahifa — joyida
      router.push(tabs[to]!.href, { transitionTypes: tabTransition(from, to) });
      // o'tish bekor bo'lsa ham sahifa qiyshiq qolmasin
      window.setTimeout(() => el.isConnected && reset(true), 1500);
    };

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: true });
    el.addEventListener("touchend", onEnd, { passive: true });
    el.addEventListener("touchcancel", onCancel, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onCancel);
    };
  }, [ref, enabled, router]);
}
