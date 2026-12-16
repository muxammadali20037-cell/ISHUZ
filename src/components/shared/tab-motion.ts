"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { appTabs } from "./nav-items";

/*
 * Pastki menyu bo'limlari: tartib raqami, "bo'limlararo o'tish" belgisi va bo'limlar keshini yangi saqlash.
 * 2026-12-16 (ega: "pastdagi tugmalar… o'tganda unga-bunga aylanayapti, harakatlanyapti… juda qotyapti"): surilish
 * animatsiyasi (View Transitions) va barmoq bilan surib bo'lim almashtirish olib tashlandi — o'tish darhol.
 */
/** Ochiq bo'lim tartib raqami (bo'limdan tashqari sahifa — -1) */
export function tabIndexOf(path: string, find: string | null): number {
  return appTabs().findIndex((t) => t.match(path, find));
}

/*
 * Bo'limlararo o'tish boshlandi — yangi sahifa kontenti AppFrame'dagi "so'nib paydo bo'lish"ni (.route-in) qilmaydi:
 * bo'lim darhol, harakatsiz almashadi (2026-12-16).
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

/*
 * Bo'limlar keshini yangi saqlash (ega, 2026-12-13: "sayt yumshoq va tezroq ishlashi kerak"). Pastki menyu bo'limlari
 * oldindan yuklanadi (Link prefetch, menyu har sahifada qayta chiziladi), lekin kesh 60 s (next.config staleTimes.static —
 * E'lonlarim/Profil raqamlari eskirmasin). Bir sahifada uzoq o'qib, keyin bo'lim bosilsa — server kutilardi: sekin telefon +
 * mobil internetda ~0.5 s hech narsa surilmay turardi (2026-12-13 o'lchov). Endi foydalanuvchi faol bo'lsa (bosish, aylantirish,
 * yozish, ilovaga qaytish) — 20 s da ko'pi bilan bir marta bo'limlar keshi tekshiriladi: yangisi bo'lsa — so'rov yo'q (Next
 * o'zi o'tkazib yuboradi), eskirgani qayta yuklanadi (har biri 1–5 KB). Trafikni tejash rejimi va 2G da — yo'q.
 */
const WARM_EVERY = 20_000;
let warmedAt = 0;
export function useKeepTabsWarm(current: number): void {
  const router = useRouter();
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? "")) return;
    const warm = () => {
      if (document.visibilityState !== "visible" || Date.now() - warmedAt < WARM_EVERY) return;
      warmedAt = Date.now();
      appTabs().forEach((tab, i) => {
        if (i !== current) router.prefetch(tab.href, { kind: "full" as PrefetchKind });
      });
    };
    const opts = { capture: true, passive: true } as const;
    // pointerdown — telefonda har qanday teginish (qisqa sahifada aylantirish "scroll" bermaydi); wheel — sichqoncha
    const events = ["pointerdown", "scroll", "wheel", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, warm, opts));
    document.addEventListener("visibilitychange", warm);
    return () => {
      events.forEach((e) => window.removeEventListener(e, warm, opts));
      document.removeEventListener("visibilitychange", warm);
    };
  }, [current, router]);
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
