import "server-only";
import { createHash } from "node:crypto";
import { LOCALES, type Locale } from "./config";
import { clientMessages } from "./translate";

/*
 * Brauzer lug'ati alohida fayl (2026-12-03, tezlik): avval har sahifa HTML'i ichida keldi (~280 KB, siqilganda ~70 KB —
 * HTML'ning to'rtdan uch qismi) va har ochilishda qayta yuklanib, qayta o'qilardi. Endi /api/i18n/<til>-<versiya>.json —
 * bir marta yuklanadi va brauzer keshida qoladi (versiya — mazmun xeshi: matn o'zgarsa, manzil ham o'zgaradi).
 */

const versions = new Map<Locale, string>();

export function clientDictVersion(locale: Locale): string {
  let v = versions.get(locale);
  if (!v) {
    v = createHash("sha256").update(JSON.stringify(clientMessages(locale))).digest("hex").slice(0, 12);
    versions.set(locale, v);
  }
  return v;
}

export function clientDictPath(locale: Locale): string {
  return `/api/i18n/${locale}-${clientDictVersion(locale)}.json`;
}

/** "/api/i18n/uz-0123456789ab.json" fayl nomi → til va versiya mosligi */
export function parseClientDictFile(file: string): { locale: Locale; current: boolean } | null {
  const m = /^([a-z]{2})-([0-9a-f]{12})\.json$/.exec(file);
  if (!m || !(LOCALES as readonly string[]).includes(m[1]!)) return null;
  const locale = m[1] as Locale;
  return { locale, current: m[2] === clientDictVersion(locale) };
}
