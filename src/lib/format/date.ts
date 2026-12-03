import { formatInTimeZone } from "date-fns-tz";
import { formatDistanceToNowStrict } from "date-fns";
import { enUS as enLocale, ru as ruLocale, uz as uzLocale, uzCyrl as ozLocale } from "date-fns/locale";
import type { Locale } from "@/lib/i18n/config";
import { TASHKENT_TZ } from "./core";

const dateLocales = { uz: uzLocale, oz: ozLocale, ru: ruLocale, en: enLocale };

/**
 * ISO → "26-sentabr 2026" (Toshkent vaqti). O'zbek imlosida kun va oy chiziqcha bilan, oy nomi kichik harf bilan yoziladi
 * (date-fns lotin lokali "26 Sentabr" beradi).
 */
export function formatDate(iso: string | Date | null | undefined, locale: Locale = "uz", pattern = "d MMMM yyyy"): string {
  if (!iso) return "";
  const out = formatInTimeZone(new Date(iso), TASHKENT_TZ, pattern, { locale: dateLocales[locale] });
  if ((locale === "uz" || locale === "oz") && /^d MMM/.test(pattern)) return out.replace(/^(\d{1,2}) (\p{L}+)/u, (_, d: string, m: string) => `${d}-${m.toLowerCase()}`);
  return out;
}

export function formatDateTime(iso: string | Date | null | undefined, locale: Locale = "uz"): string {
  return formatDate(iso, locale, "d MMM yyyy, HH:mm");
}

export function formatTime(iso: string | Date | null | undefined): string {
  return formatDate(iso, "uz", "HH:mm");
}

const JUST_NOW: Record<Locale, string> = { uz: "hozirgina", oz: "ҳозиргина", ru: "только что", en: "just now" };

/** "3 soat oldin" / "3 часа назад"; bir daqiqagacha — "hozirgina" ("0 sekund oldin" emas) */
export function formatRelative(iso: string | Date | null | undefined, locale: Locale = "uz"): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Math.abs(Date.now() - d.getTime()) < 60_000) return JUST_NOW[locale];
  return formatDistanceToNowStrict(d, { addSuffix: true, locale: dateLocales[locale] });
}
