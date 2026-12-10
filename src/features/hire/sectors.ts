import { Factory, HardHat, Headset, ShoppingCart, Truck, UtensilsCrossed, type LucideIcon } from "lucide-react";

/**
 * /xodim-kerak sohalari — egasining birinchi 30 ish beruvchi ro'yxati (2026-12-10): kafe va restoranlar, do'konlar va
 * supermarketlar, qurilish, ishlab chiqarish, yetkazib berish va logistika, xizmat ko'rsatish markazlari.
 * Har sohada 4 ta tez lavozim: bosilsa — tayyor gap ("Kafega ofitsiant kerak") yozuv maydoniga tushadi va uni
 * davom ettirish mumkin. Matnlar — welcome.hire.sectors.<key> va welcome.hire.roles.<key>_<n>[_text].
 */
export const HIRE_SECTORS = [
  { key: "cafe", slug: "kafe", icon: UtensilsCrossed },
  { key: "shop", slug: "dokon", icon: ShoppingCart },
  { key: "build", slug: "qurilish", icon: HardHat },
  { key: "factory", slug: "sex", icon: Factory },
  { key: "delivery", slug: "yetkazib-berish", icon: Truck },
  { key: "service", slug: "xizmat", icon: Headset },
] as const satisfies readonly { key: string; slug: string; icon: LucideIcon }[];

export type HireSectorKey = (typeof HIRE_SECTORS)[number]["key"];

/**
 * Har soha reklamasi o'z havolasi bilan keladi (ega, 2026-12-10: "har bir yo'nalishga alohida"): /xodim-kerak?soha=kafe —
 * soha oldindan tanlangan (lavozimlar darhol ko'rinadi) va sarlavha shu sohaga (welcome.hire.titles.<key>).
 * Noma'lum qiymat — oddiy sahifa.
 */
export function sectorFromSlug(value: unknown): HireSectorKey | null {
  return typeof value === "string" ? (HIRE_SECTORS.find((s) => s.slug === value)?.key ?? null) : null;
}

export const HIRE_ROLE_COUNT = 4;

/** Yozuv maydonidan /post/vacancy?q=… ga o'tadigan gap uzunligi (VacancyPost ham 300 belgigacha oladi) */
export const HIRE_TEXT_MAX = 300;

/** Yozilgan gap bilan vakansiya joylash sahifasi: 2 belgidan qisqa bo'lsa — yordamchi o'z misollaridan boshlaydi */
export function hirePostHref(text: string): string {
  const q = text.trim().slice(0, HIRE_TEXT_MAX);
  return q.length >= 2 ? `/post/vacancy?q=${encodeURIComponent(q)}` : "/post/vacancy";
}

/** Sahifadagi yozuv bloki va maydoni (pastki "Vakansiya joylash" tugmasi shu yerga olib keladi) */
export const HIRE_COMPOSER_ID = "hire-composer";
export const HIRE_TEXT_ID = "hire-text";
