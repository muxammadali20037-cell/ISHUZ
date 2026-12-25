/**
 * Davlat bazasidagi (ish.mehnat.uz) vakansiyalar — ko'rsatish yordamchilari (toza funksiyalar; server va client).
 * Manba sharti: «Materiallardan foydalanganda ish.mehnat.uz saytiga havola berilishi shart» — har kartada va sahifada havola.
 */
import { latinToCyrillic } from "@/lib/i18n/translit";
import type { Locale } from "@/lib/i18n/config";

export const GOV_SOURCE_HOST = "ish.mehnat.uz";

export function govSourceUrl(externalId: number): string {
  return `https://${GOV_SOURCE_HOST}/vacancies/${externalId}`;
}

/** Tashkilot turi qisqartmalari — katta harfda qoladi */
const ABBR = new Set(["MCHJ", "AJ", "DUK", "DM", "DK", "XK", "QK", "OK", "MTM", "DMTT", "YATT", "UK", "ATB", "AT", "MChJ", "XAJ", "SIU", "IIB", "FVV", "UZ", "IT", "QFY", "MFY", "OTM", "TTJ"]);

/**
 * Davlat reyestridagi nomlar ko'pincha butunlay KATTA harfda («"TOSHKENT SHAHAR VETERINARIYA ..." MCHJ») — o'qishga og'ir.
 * Katta harfli nom so'zlari bosh harfli qilinadi; qisqartmalar (MCHJ, AJ, DUK) va rim raqamlari o'zgarmaydi.
 */
export function prettyOrg(name: string): string {
  const s = name.replace(/\s+/g, " ").trim();
  const letters = s.replace(/[^\p{L}]/gu, "");
  if (!letters) return s;
  const upper = letters.replace(/[^\p{Lu}]/gu, "").length;
  if (upper / letters.length < 0.7) return s;
  return s.replace(/[\p{L}'‘’ʻʼ`]+/gu, (w) => {
    const bare = w.replace(/['‘’ʻʼ`]/g, "");
    if (ABBR.has(bare.toUpperCase()) || /^[IVXLC]+$/.test(bare)) return w.toUpperCase();
    if (bare.length <= 1) return w.toLowerCase();
    const lower = w.toLowerCase();
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  });
}

export type GovEducation = "higher" | "secondary_special" | "secondary" | "none";

/** ish.mehnat.uz ta'lim kodlari (В/О, ССПО, Н/Т …) → kalit; noma'lum — null (asl matn ko'rsatiladi) */
export function govEducation(code: string | null | undefined): GovEducation | null {
  const c = (code ?? "").toUpperCase().replace(/[\s.]/g, "");
  if (!c) return null;
  if (["В/О", "ВО", "OLIY", "V/O", "VO"].includes(c)) return "higher";
  if (["ССПО", "СПО", "ССО", "СС", "SSPO", "SPO", "SSO"].includes(c)) return "secondary_special";
  if (["СО", "О/С", "ОС", "SO", "O/S"].includes(c)) return "secondary";
  if (["Н/Т", "НТ", "N/T", "NT"].includes(c)) return "none";
  return null;
}

/** Sarlavha tilga qarab: rus — ruscha nom (bo'lsa); kirill interfeys — asl kirill nom yoki lotindan o'girilgan; aks holda lotin */
export function govTitle(row: { title: string; title_ru: string | null; title_orig?: string | null }, locale: Locale): string {
  if (locale === "ru" && row.title_ru) return row.title_ru;
  if (locale === "oz") {
    const orig = row.title_orig ?? "";
    return /[А-Яа-яЎўҚқҒғҲҳ]/.test(orig) ? orig : latinToCyrillic(row.title);
  }
  return row.title;
}

/** Kirill interfeysda lotin matnni o'giradi (tashkilot, batafsil matn); boshqa tillarda o'zgarmaydi */
export function govText(text: string, locale: Locale): string {
  return locale === "oz" ? latinToCyrillic(text) : text;
}

/** Bir xil boilerplate («O'rnatilgan lavozim yo'riqnomasi talablarini bajarish») — sahifada ko'rsatishga arzimaydi */
export function isBoilerplate(text: string | null | undefined): boolean {
  const t = (text ?? "").toLowerCase().replace(/[^\p{L}\s]/gu, "").replace(/\s+/g, " ").trim();
  if (t.length < 3) return true;
  return /^ornatilgan lavozim yoriqnomasi talablarini bajarish$/.test(t) || t === "ahamiyatsiz" || t === "yoq";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface GovListParams {
  nodeId: string | null;
  q: string;
  region: string | null;
  districtId: string | null;
  page: number;
}

/** /davlat-vakansiyalar manzili (kasb tuguni, matn, hudud sluggi, tuman, sahifa) */
export function govListHref(p: Partial<GovListParams>): string {
  const s = new URLSearchParams();
  if (p.nodeId) s.set("p", p.nodeId);
  if (p.q?.trim()) s.set("q", p.q.trim().slice(0, 80));
  if (p.region) s.set("region", p.region);
  if (p.districtId) s.set("district", p.districtId);
  if (p.page && p.page > 1) s.set("page", String(p.page));
  const qs = s.toString();
  return qs ? `/davlat-vakansiyalar?${qs}` : "/davlat-vakansiyalar";
}

export function parseGovListParams(sp: Record<string, string | string[] | undefined>): GovListParams {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
  };
  const p = one("p");
  const district = one("district");
  const region = one("region");
  const page = Number.parseInt(one("page"), 10);
  return {
    nodeId: UUID.test(p) ? p : null,
    q: one("q").slice(0, 80),
    region: /^[a-z0-9_-]{2,40}$/.test(region) ? region : null,
    districtId: UUID.test(district) ? district : null,
    page: Number.isFinite(page) && page > 1 ? Math.min(page, 250) : 1,
  };
}
