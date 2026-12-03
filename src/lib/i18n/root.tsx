"use client";

import { use, type ReactNode } from "react";
import type { Locale } from "./config";
import type { Dict } from "./core";
import { I18nProvider } from "./client";

/*
 * Ildiz tarjima provayderi (2026-12-03, tezlik): lug'at sahifa HTML'i ichida kelmaydi — alohida keshlangan fayldan
 * (`src`, <head>'da oldindan yuklanadi). Server chizishida — o'sha lug'at to'g'ridan-to'g'ri (tarmoqsiz). Lug'at kelguncha
 * sahifa serverdan kelgan ko'rinishda turadi (jonlanish shu payt kutadi); xato bo'lsa — 3 marta qayta urinadi.
 */

const cache = new Map<string, Promise<Dict>>();

async function fetchDict(src: string): Promise<Dict> {
  let last: unknown = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(src, { credentials: "same-origin" });
      if (res.ok) return (await res.json()) as Dict;
      last = new Error(`i18n ${res.status}`);
    } catch (e) {
      last = e;
    }
    await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
  }
  throw last;
}

function loadDict(locale: Locale, src: string): Promise<Dict> {
  let p = cache.get(src);
  if (!p) {
    p = typeof window === "undefined" ? import("./translate").then((m) => m.clientMessages(locale)) : fetchDict(src);
    cache.set(src, p);
    // muvaffaqiyatsiz — keyingi chizishda yangidan (masalan, aloqa qaytgach)
    p.catch(() => cache.delete(src));
  }
  return p;
}

export function I18nRoot({ locale, src, children }: { locale: Locale; src: string; children: ReactNode }) {
  const messages = use(loadDict(locale, src));
  return (
    <I18nProvider locale={locale} messages={messages}>
      {children}
    </I18nProvider>
  );
}
