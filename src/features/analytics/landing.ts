"use client";

import { track } from "./client";
import { SOURCE_COOKIE, SOURCE_COOKIE_MAX_AGE, decodeTouch, deriveTouch, encodeTouch, touchKey, touchProps } from "./source";

const SESSION_KEY = "ib_landed";

function readCookie(name: string): string | null {
  const hit = document.cookie.split("; ").find((c) => c.startsWith(`${name}=`));
  return hit ? hit.slice(name.length + 1) : null;
}

/**
 * Telegram Mini App belgisi: manzildagi #tgWebAppData…; u bo'lmasa (SDK yoki ichki o'tish hash'ni olib tashlagan) —
 * SDK saqlagan sessionStorage "__telegram__initParams" (layout.tsx dagi kabi). Natija deriveTouch uchun hash ko'rinishida.
 */
function telegramHash(): string {
  if (window.location.hash.includes("tgWebAppData")) return window.location.hash;
  try {
    const stored = JSON.parse(window.sessionStorage.getItem("__telegram__initParams") ?? "null") as Record<string, unknown> | null;
    if (stored && typeof stored.tgWebAppData === "string") {
      const start = typeof stored.tgWebAppStartParam === "string" ? stored.tgWebAppStartParam : "";
      return `#tgWebAppData=1${start ? `&tgWebAppStartParam=${encodeURIComponent(start)}` : ""}`;
    }
  } catch {
    // saqlangan qiymat yo'q yoki buzilgan
  }
  return "";
}

/**
 * Sahifa ochilganda bir marta: manbani aniqlaydi, `ib_src` ni yangilaydi (faqat tashqi manba bo'lsa) va sessiyada bir
 * marta `landing` hodisasini yuboradi. Sessiya ichida yangi kampaniya havolasi bilan qaytsa — yana bir marta.
 * Admin panelda ishlamaydi. Hech qachon xato tashlamaydi.
 */
export function captureLanding(): void {
  try {
    if (window.location.pathname.startsWith("/admin")) return;
    const touch = deriveTouch({
      search: window.location.search,
      referrer: document.referrer,
      host: window.location.hostname,
      hash: telegramHash(),
    });
    if (touch.src !== "direct") {
      const prev = decodeTouch(readCookie(SOURCE_COOKIE));
      if (!prev || touchKey(prev) !== touchKey(touch)) {
        const secure = window.location.protocol === "https:" ? "; secure" : "";
        document.cookie = `${SOURCE_COOKIE}=${encodeURIComponent(encodeTouch(touch))}; path=/; max-age=${SOURCE_COOKIE_MAX_AGE}; samesite=lax${secure}`;
      }
    }
    let seen: string | null = null;
    try {
      seen = window.sessionStorage.getItem(SESSION_KEY);
    } catch {
      // sessionStorage yopiq (maxfiy rejim) — har ochilishda yuboriladi, /api/e cheklovi bor
    }
    const key = touchKey(touch);
    if (seen && (touch.src === "direct" || seen === key)) return;
    try {
      window.sessionStorage.setItem(SESSION_KEY, key);
    } catch {
      // yuqoridagi izoh
    }
    const segment = window.location.pathname.split("/")[1] ?? "";
    track("landing", { ...touchProps(touch), path: `/${segment}`.slice(0, 40) });
  } catch {
    // statistika hech qachon asosiy ishni buzmaydi
  }
}
