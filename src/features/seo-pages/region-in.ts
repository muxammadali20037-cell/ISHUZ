/**
 * Hudud nomi "qayerda?" shaklida — odamlar Google'ga shunday yozadi: "Toshkentda ish", "Samarqandda ish",
 * "Работа в Ташкенте". Sahifa sarlavhasi va havolalar matni uchun. Sof modul (runtime import yo'q).
 */
import { latinToCyrillic } from "@/lib/i18n/translit";
import type { Locale } from "@/lib/i18n/config";

const UZ: Record<string, string> = {
  tashkent_city: "Toshkentda",
  tashkent_region: "Toshkent viloyatida",
  samarkand: "Samarqandda",
  bukhara: "Buxoroda",
  andijan: "Andijonda",
  namangan: "Namanganda",
  fergana: "Farg'onada",
  kashkadarya: "Qashqadaryoda",
  surkhandarya: "Surxondaryoda",
  jizzakh: "Jizzaxda",
  syrdarya: "Sirdaryoda",
  navoi: "Navoiyda",
  khorezm: "Xorazmda",
  karakalpakstan: "Qoraqalpog'istonda",
};

const RU: Record<string, string> = {
  tashkent_city: "в Ташкенте",
  tashkent_region: "в Ташкентской области",
  samarkand: "в Самарканде",
  bukhara: "в Бухаре",
  andijan: "в Андижане",
  namangan: "в Намангане",
  fergana: "в Фергане",
  kashkadarya: "в Кашкадарье",
  surkhandarya: "в Сурхандарье",
  jizzakh: "в Джизаке",
  syrdarya: "в Сырдарье",
  navoi: "в Навои",
  khorezm: "в Хорезме",
  karakalpakstan: "в Каракалпакстане",
};

const EN: Record<string, string> = {
  tashkent_city: "in Tashkent",
  tashkent_region: "in Tashkent Region",
  samarkand: "in Samarkand",
  bukhara: "in Bukhara",
  andijan: "in Andijan",
  namangan: "in Namangan",
  fergana: "in Fergana",
  kashkadarya: "in Kashkadarya",
  surkhandarya: "in Surkhandarya",
  jizzakh: "in Jizzakh",
  syrdarya: "in Syrdarya",
  navoi: "in Navoi",
  khorezm: "in Khorezm",
  karakalpakstan: "in Karakalpakstan",
};

/** Ma'lum hudud uchun "Toshkentda" / "в Ташкенте" / "in Tashkent"; noma'lum slug — null (eski sarlavha ishlatiladi) */
export function regionIn(slug: string | null | undefined, locale: Locale): string | null {
  if (!slug) return null;
  const uz = UZ[slug];
  if (!uz) return null;
  if (locale === "ru") return RU[slug] ?? null;
  if (locale === "en") return EN[slug] ?? null;
  if (locale === "oz") return latinToCyrillic(uz);
  return uz;
}

/** Ommabop hududlar (havolalar qatori uchun) — aholi va qidiruv soni bo'yicha */
export const POPULAR_REGIONS = ["tashkent_city", "samarkand", "fergana", "andijan", "namangan", "bukhara", "tashkent_region", "kashkadarya"] as const;

export const REGION_IN_SLUGS = Object.keys(UZ);
