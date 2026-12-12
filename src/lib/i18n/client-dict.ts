import "server-only";
import { createHash } from "node:crypto";
import { LOCALES, type Locale } from "./config";
import { clientMessages } from "./translate";

/*
 * Brauzer lug'ati alohida fayl (2026-12-03, tezlik): avval har sahifa HTML'i ichida keldi (~280 KB, siqilganda ~70 KB —
 * HTML'ning to'rtdan uch qismi) va har ochilishda qayta yuklanib, qayta o'qilardi. Endi /api/i18n/<til>-<versiya>.json —
 * bir marta yuklanadi va brauzer keshida qoladi (versiya — mazmun xeshi: matn o'zgarsa, manzil ham o'zgaradi).
 */

const versions = new Map<string, string>();

/** `full` — to'liq lug'at (zaxira: qisqartirilganda yo'q kalit so'ralganda, I18nRoot) */
export function clientDictVersion(locale: Locale, full = false): string {
  const id = `${locale}${full ? "-full" : ""}`;
  let v = versions.get(id);
  if (!v) {
    v = createHash("sha256").update(JSON.stringify(clientMessages(locale, { full }))).digest("hex").slice(0, 12);
    versions.set(id, v);
  }
  return v;
}

export function clientDictPath(locale: Locale, full = false): string {
  return `/api/i18n/${locale}-${clientDictVersion(locale, full)}${full ? "-full" : ""}.json`;
}

/** "/api/i18n/uz-0123456789ab.json" (yoki "…-full.json") fayl nomi → til, to'liqmi va versiya mosligi */
export function parseClientDictFile(file: string): { locale: Locale; current: boolean; full: boolean } | null {
  const m = /^([a-z]{2})-([0-9a-f]{12})(-full)?\.json$/.exec(file);
  if (!m || !(LOCALES as readonly string[]).includes(m[1]!)) return null;
  const locale = m[1] as Locale;
  const full = !!m[3];
  return { locale, current: m[2] === clientDictVersion(locale, full), full };
}
