import type { Locale } from "@/lib/i18n/config";

/*
 * Yengil formatlash (tashqi kutubxonasiz): pul, maosh, ism, telefon ko'rinishi, e'lon kuni. Har sahifadagi umumiy qism
 * (yuqori panel, kartalar) shu fayldan oladi. Telefon maydoni — ./phone (libphonenumber), sanalar — ./date (date-fns):
 * ular faqat kerak bo'lgan sahifada yuklanadi (2026-12-03, tezlik). "@/lib/format" (hammasi) — faqat testlar uchun.
 */

export const TASHKENT_TZ = "Asia/Tashkent";
const TASHKENT_OFFSET_MS = 5 * 3600_000;

/** Valyuta nomi har tilning o'z yozuvida (o'zbek kirillda ham — "сўм", lotincha "so'm" aralashmasin) */
const CURRENCY: Record<Locale, string> = { uz: "so'm", oz: "сўм", ru: "сум", en: "UZS" };

/** 5000000 → "5 000 000 so'm" (oz: "5 000 000 сўм", ru: "5 000 000 сум") */
export function formatMoney(amount: number | null | undefined, locale: Locale = "uz", opts: { withCurrency?: boolean } = {}): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return "";
  const n = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  if (opts.withCurrency === false) return n;
  return `${n} ${CURRENCY[locale]}`;
}

/** Maosh oralig'i: "5 000 000 – 7 000 000 so'm", "kamida 5 000 000 so'm" (labels.from — common.labels.salary_from), "Kelishiladi" */
export function formatSalaryRange(
  from: number | null | undefined,
  to: number | null | undefined,
  locale: Locale,
  labels: { negotiable: string; from: string; to: string },
): string {
  if (!from && !to) return labels.negotiable;
  if (from && to) {
    if (from === to) return formatMoney(from, locale);
    return `${formatMoney(from, locale, { withCurrency: false })} – ${formatMoney(to, locale)}`;
  }
  if (from) return `${labels.from} ${formatMoney(from, locale)}`;
  return `${labels.to} ${formatMoney(to, locale)}`;
}

/**
 * Maosh va uning davri — sayt (SalaryText) bilan bir xil qoida: "5 000 000 – 7 000 000 so'm/oy", "kamida 250 000 so'm/kun",
 * "Kelishiladi". `suffixOf` — davr qo'shimchasi (enums.salary_type_suffix): "/oy", "/kun", "/soat", " · ishbay".
 * Telegram xabarlari va bot shu funksiyadan foydalanadi — davrsiz summa (300 000 — kuniga yoki oyiga?) chiqmasin.
 */
export function formatSalaryWithPeriod(
  s: { from: number | null | undefined; to: number | null | undefined; type: string | null | undefined; negotiable?: boolean | null },
  locale: Locale,
  labels: { negotiable: string; from: string; to: string },
  suffixOf: (type: string) => string,
): string {
  if (s.negotiable || (!s.from && !s.to)) return labels.negotiable;
  const text = formatSalaryRange(s.from, s.to, locale, labels);
  return s.type && s.type !== "negotiable" ? `${text}${suffixOf(s.type)}` : text;
}

/** Qisqa ko'rinish: 5 000 000 → "5 mln", 750 000 → "750 ming" */
export function formatMoneyShort(amount: number | null | undefined, locale: Locale = "uz"): string {
  if (!amount) return "";
  const mln = { uz: "mln", oz: "млн", ru: "млн", en: "M" }[locale];
  const thousand = { uz: "ming", oz: "минг", ru: "тыс.", en: "K" }[locale];
  if (amount >= 1_000_000) {
    const v = amount / 1_000_000;
    return `${Number.isInteger(v) ? v : v.toFixed(1).replace(/\.0$/, "")} ${mln}`;
  }
  if (amount >= 1000) return `${Math.round(amount / 1000)} ${thousand}`;
  return String(amount);
}

/**
 * "+998901234567" → "+998 90 123 45 67". Faqat O'zbekiston raqamlari (saytda boshqasi saqlanmaydi: normalizePhone); boshqa
 * ko'rinish — o'zgarishsiz. libphonenumber'siz (2026-12-03, tezlik: u har sahifaga ~150 KB qo'shardi) — natija u bilan bir xil
 * (core.test.ts solishtiradi).
 */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  let d = phone.replace(/\D/g, "");
  if (!phone.trim().startsWith("+") && d.length === 9) d = `998${d}`;
  if (d.length !== 12 || !d.startsWith("998")) return phone;
  return `+998 ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10)}`;
}

/** Bosilganda qo'ng'iroq: "+998 90 123-45-67" → "tel:+998901234567" (faqat raqam va +) */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** E'lon sanasi kartada: Toshkent kuni bo'yicha "today" | "yesterday" | null (undan oldin — sana ko'rsatiladi) */
export function postedDay(iso: string | Date | null | undefined, now: Date = new Date()): "today" | "yesterday" | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  // Toshkent — doimiy UTC+5 (yozgi vaqt yo'q): kun kaliti soat mintaqasi kutubxonasisiz
  const key = (x: Date) => new Date(x.getTime() + TASHKENT_OFFSET_MS).toISOString().slice(0, 10);
  if (key(d) === key(now)) return "today";
  if (key(d) === key(new Date(now.getTime() - 86_400_000))) return "yesterday";
  return null;
}

/** Qisqa oy nomlari — date-fns'ning "d MMM" natijasi bilan bir xil (core.test.ts solishtiradi) */
const MONTH_SHORT: Record<Locale, readonly string[]> = {
  uz: ["yan", "fev", "mar", "apr", "may", "iyun", "iyul", "avg", "sen", "okt", "noy", "dek"],
  oz: ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"],
  ru: ["янв.", "фев.", "мар.", "апр.", "мая", "июн.", "июл.", "авг.", "сент.", "окт.", "нояб.", "дек."],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

/** Kartadagi sana (Toshkent kuni): "15-dek" (uz, oz), "15 дек." (ru), "15 Dec" (en) — formatDate(iso, locale, "d MMM") kabi, date-fns'siz */
export function formatDayMonth(iso: string | Date | null | undefined, locale: Locale = "uz"): string {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + TASHKENT_OFFSET_MS);
  if (Number.isNaN(d.getTime())) return "";
  const day = d.getUTCDate(), month = MONTH_SHORT[locale][d.getUTCMonth()];
  return locale === "uz" || locale === "oz" ? `${day}-${month}` : `${day} ${month}`;
}

/** "08:00:00" (Postgres time) → "08:00" */
export function formatWorkTime(time: string | null | undefined): string {
  if (!time) return "";
  return time.slice(0, 5);
}

/** Tug'ilgan sanadan yosh */
export function ageFromBirthDate(birthDate: string | null | undefined): number | null {
  if (!birthDate) return null;
  const d = new Date(birthDate);
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age;
}

/** Masofa: 1.83 → "1.8 km" */
export function formatDistance(km: number | null | undefined, locale: Locale = "uz"): string {
  if (km === null || km === undefined) return "";
  const unit = locale === "ru" ? "км" : "km";
  if (km < 1) return `${Math.round(km * 1000)} ${locale === "ru" ? "м" : "m"}`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} ${unit}`;
}

/** "Ali Valiyev" → "AV" */
export function initials(first?: string | null, last?: string | null): string {
  return `${(first ?? "").trim().charAt(0)}${(last ?? "").trim().charAt(0)}`.toUpperCase() || "?";
}

export function fullName(first?: string | null, last?: string | null): string {
  return [first, last].filter(Boolean).join(" ").trim();
}

/** Familiyani qisqartirish: "Ali Valiyev" → "Ali V." (nomzod kartasi uchun) */
export function shortName(first?: string | null, lastInitial?: string | null): string {
  return lastInitial ? `${first ?? ""} ${lastInitial}.`.trim() : (first ?? "");
}
