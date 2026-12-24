import { serviceFromText } from "@/features/masters/trade";

/**
 * Telegram bot orqali e'lon berish — sof mantiq (I/O yo'q, testlanadi). Ega (2026-12-24): «/start bosilishi bilan: ishchi
 * qidiryapman, ish qidiryapman, xizmatimni reklama qilmoqchiman, xizmat qidiryapman… bosqichlarni tushunarli qilib, bot aqlli
 * bo'lsin, odamlar qochmasin».
 *
 * Qochmasin degani: savol bittadan, ko'pi tugma bilan; ma'lum narsa (Telegram raqami, ism, birinchi gapda aytilgan joy va
 * maosh) qayta so'ralmaydi — keyingi savol har doim «birinchi javobsiz savol»; har savolda «2/6» va «⬅️ Orqaga».
 */

export type PostFlow = "vacancy" | "master" | "find";

export interface VacancyDraft {
  title: string | null;
  professionNodeId: string | null;
  /** ro'yxatda yo'q kasb: yozilgan nom va tanlangan soha */
  custom: { text: string; categoryId: string | null } | null;
  regionId: string | null;
  districtId: string | null;
  /** tuman bo'yicha qaror qilindi (aniq tuman yoki «butun viloyat») */
  districtChosen: boolean;
  negotiable: boolean | null;
  salaryFrom: number | null;
  salaryTo: number | null;
  /** «ish haqida» — o'tkazib yuborilsa "" (tavsif o'zi yoziladi) */
  description: string | null;
  employerType: "person" | "company" | null;
  orgName: string | null;
  phone: string | null;
}

export interface MasterDraft {
  categoryId: string | null;
  service: string | null;
  regionId: string | null;
  districtId: string | null;
  districtChosen: boolean;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
}

export interface FindDraft {
  query: string | null;
  categorySlug: string | null;
  regionSlug: string | null;
  /** hudud bo'yicha qaror qilindi (aniq viloyat yoki «hamma joyda») */
  regionChosen: boolean;
}

export const emptyVacancy = (): VacancyDraft => ({
  title: null,
  professionNodeId: null,
  custom: null,
  regionId: null,
  districtId: null,
  districtChosen: false,
  negotiable: null,
  salaryFrom: null,
  salaryTo: null,
  description: null,
  employerType: null,
  orgName: null,
  phone: null,
});

export const emptyMaster = (): MasterDraft => ({
  categoryId: null,
  service: null,
  regionId: null,
  districtId: null,
  districtChosen: false,
  firstName: null,
  lastName: null,
  phone: null,
});

export const emptyFind = (): FindDraft => ({ query: null, categorySlug: null, regionSlug: null, regionChosen: false });

export type VacancyStep = "what" | "category" | "region" | "district" | "salary" | "about" | "who" | "org" | "phone" | "review";
export type MasterStep = "what" | "category" | "region" | "district" | "name" | "phone" | "review";
export type FindStep = "what" | "region" | "results";
export type PostStep = VacancyStep | MasterStep | FindStep;

/** hudud tumanlari (tumani yo'q hudud — tuman so'ralmaydi) */
export type HasDistricts = (regionId: string) => boolean;

/** vakansiya: birinchi javobsiz savol */
export function nextVacancyStep(d: VacancyDraft, hasDistricts: HasDistricts): VacancyStep {
  if (!d.professionNodeId && !d.custom) return "what";
  if (d.custom && !d.custom.categoryId) return "category";
  if (!d.regionId) return "region";
  if (!d.districtChosen && hasDistricts(d.regionId)) return "district";
  if (d.negotiable === null) return "salary";
  if (d.description === null) return "about";
  if (!d.employerType) return "who";
  // kompaniya nomi; shaxs — ismi (profilda yoki Telegram'da bo'lmasa)
  if (!d.orgName) return "org";
  if (!d.phone) return "phone";
  return "review";
}

/** usta e'loni: birinchi javobsiz savol (ism Telegram'dan ma'lum bo'lsa — so'ralmaydi) */
export function nextMasterStep(d: MasterDraft, hasDistricts: HasDistricts): MasterStep {
  if (!d.service) return "what";
  if (!d.categoryId) return "category";
  if (!d.regionId) return "region";
  if (!d.districtChosen && hasDistricts(d.regionId)) return "district";
  if (!d.firstName) return "name";
  if (!d.phone) return "phone";
  return "review";
}

export function nextFindStep(d: FindDraft): FindStep {
  if (!d.categorySlug && !d.query) return "what";
  if (!d.regionChosen) return "region";
  return "results";
}

/** «2/6» uchun: ko'rinadigan savollar ro'yxati (tekshirish sahifasi hisobga kirmaydi) */
export function vacancySteps(d: VacancyDraft, hasDistricts: HasDistricts): VacancyStep[] {
  const out: VacancyStep[] = ["what"];
  if (d.custom) out.push("category");
  out.push("region");
  if (!d.regionId || hasDistricts(d.regionId)) out.push("district");
  out.push("salary", "about", "who");
  if (d.employerType === "company" || (d.employerType === "person" && !d.orgName)) out.push("org");
  out.push("phone");
  return out;
}

export function masterSteps(d: MasterDraft, hasDistricts: HasDistricts, askName: boolean): MasterStep[] {
  const out: MasterStep[] = ["what", "region"];
  if (!d.regionId || hasDistricts(d.regionId)) out.push("district");
  if (askName) out.push("name");
  out.push("phone");
  return out;
}

export function progressOf<S extends string>(steps: S[], step: S): { n: number; total: number } {
  const i = steps.indexOf(step);
  return { n: i < 0 ? steps.length : i + 1, total: steps.length };
}

// ---------------------------------------------------------------------------
// Maosh
// ---------------------------------------------------------------------------

export const SALARY_PRESETS: readonly { key: string; from: number; to: number | null }[] = [
  { key: "2-3", from: 2_000_000, to: 3_000_000 },
  { key: "3-5", from: 3_000_000, to: 5_000_000 },
  { key: "5-8", from: 5_000_000, to: 8_000_000 },
  { key: "8-12", from: 8_000_000, to: 12_000_000 },
  { key: "12+", from: 12_000_000, to: null },
];

const NEGOTIABLE = /(kelish|келиш|договор|dogovor|negotia)/i;
const MILLION = /^(mln|million|mil|m|млн|миллион)\.?$/i;
const THOUSAND = /^(ming|минг|тыс|тысяч|k)\.?$/i;

/** "4 mln", "3-5 mln", "4 000 000", "4.5m", "800 ming", "kelishiladi" → maosh oralig'i. Tushunilmasa — null. */
export function parseSalaryRange(text: string): { negotiable: true } | { negotiable: false; from: number | null; to: number | null } | null {
  const lower = text.toLowerCase();
  const CURRENCY = /so['ʻ’`]?m|сум|сўм|\bsum\b|uzs/g;
  // «so'm» aytilgan va birlik yo'q — son so'mda ("800000 so'm"); aytilmagan kichik son — million ("3-5")
  const currency = CURRENCY.test(lower);
  const s = lower.replace(CURRENCY, " ").trim();
  if (!s) return null;
  if (NEGOTIABLE.test(s)) return { negotiable: true };
  // raqamlar va ularning birligi: "3-5 mln" → 3 va 5 (birlik ikkinchisidan), "4 000 000" → 4000000
  const joined = s.replace(/(\d)[\s\u00a0'’]+(?=\d{3}\b)/g, "$1");
  const re = /(\d+(?:[.,]\d+)?)\s*([a-zа-яё.]*)/gi;
  const nums: { v: number; unit: string }[] = [];
  for (const m of joined.matchAll(re)) nums.push({ v: Number(m[1]!.replace(",", ".")), unit: m[2] ?? "" });
  if (!nums.length || nums.length > 2) return null;
  const lastUnit = nums.at(-1)!.unit;
  const scale = (n: { v: number; unit: string }, fallback: string) => {
    const u = n.unit || fallback;
    if (MILLION.test(u)) return Math.round(n.v * 1_000_000);
    if (THOUSAND.test(u)) return Math.round(n.v * 1_000);
    // birliksiz kichik son — million deb tushuniladi ("3-5" → 3–5 mln); katta son yoki «so'm» bilan — so'mda
    if (!currency && n.v > 0 && n.v < 100) return Math.round(n.v * 1_000_000);
    return Math.round(n.v);
  };
  const values = nums.map((n) => scale(n, lastUnit));
  if (values.some((v) => !Number.isFinite(v) || v < 100_000 || v > 1_000_000_000)) return null;
  const [a, b] = values;
  if (b === undefined) return { negotiable: false, from: a!, to: null };
  return a! <= b ? { negotiable: false, from: a!, to: b } : { negotiable: false, from: b, to: a! };
}

// ---------------------------------------------------------------------------
// Matn
// ---------------------------------------------------------------------------

/** +998XXXXXXXXX (bo'shliq, chiziqcha, qavs, 998 siz 9 raqam) — bo'lmasa null */
export function parseUzPhone(text: string): string | null {
  const digits = text.replace(/[^\d]/g, "");
  const nine = digits.length === 9 ? digits : digits.length === 12 && digits.startsWith("998") ? digits.slice(3) : null;
  // saytdagi tekshiruv bilan bir xil (+998 va 9 raqam); operator kodi cheklanmaydi — yangi kodlar ham o'tsin
  if (!nine || !/^[2-9]\d{8}$/.test(nine)) return null;
  return `+998${nine}`;
}

export function cleanLine(text: string, max: number): string {
  return text.replace(/\s+/g, " ").trim().slice(0, max);
}

/** "anvar karimov" → Anvar / Karimov; bitta so'z — familiyasiz */
export function parseName(text: string): { first: string; last: string } | null {
  const words = cleanLine(text, 80)
    .split(" ")
    .filter((w) => /^[\p{L}'ʻ’`-]{2,}$/u.test(w));
  if (!words.length || words.length > 4) return null;
  const cap = (w: string) => w.charAt(0).toLocaleUpperCase("uz") + w.slice(1).toLocaleLowerCase("uz");
  return { first: cap(words[0]!).slice(0, 40), last: words.slice(1).map(cap).join(" ").slice(0, 40) };
}

export function capitalize(text: string): string {
  const s = cleanLine(text, 120);
  return s.charAt(0).toLocaleUpperCase("uz") + s.slice(1);
}

// ---------------------------------------------------------------------------
// Birinchi gap: niyat (sessiyasiz yozilgan matn)
// ---------------------------------------------------------------------------

export type Intent = "hire" | "job" | "ad" | "find";

// so'z boshi bilan (qo'shimchalar: "ko'rsataman", "qidiryapman"); matn — normalizeText (lotin, kichik harf)
const HIRE = /\b(ishchi|xodim|hodim|ishga odam|odam kerak|rabotnik|sotrudnik|trebuet|vakansiya)/;
const JOB = /\b(ish (kerak|kere|kerek|qidir|izla|topish)|ishga (kir|olin|joylash)|ishchu rabot|ishu rabot|nujna rabot|rabota (nuj|kerak))/;
const AD = /\b(xizmat (ko'rsat|korsat|qilaman)|reklama|ustaman|xizmatimni|okazyvayu uslug|uslugi okazyva)/;
const NEED = /\b(kerak|kere|kerek|zarur|trebuet|nujen|nujna|nujno)/;
const FIND = /\b(usta (kerak|kere|chaqir|qidir|topish)|ustasi kerak|xizmat (kerak|qidir)|master nujen|nujen master|vyzvat mastera)/;

/**
 * Menyusiz yozilgan birinchi gapdan niyat (normallashtirilgan, lotin): aniq bo'lsa — o'sha oqim boshlanadi, gap birinchi javob
 * sifatida ishlatiladi ("Chilonzorda sotuvchi kerak, 4 mln" → vakansiya, kasb, joy va maosh tayyor). Noaniq — null (menyu).
 */
export function detectIntent(norm: string): Intent | null {
  if (JOB.test(norm)) return "job";
  if (AD.test(norm)) return "ad";
  if (FIND.test(norm)) return "find";
  if (HIRE.test(norm)) return "hire";
  // «… kerak» (kasb + kerak): usta kasbi bo'lsa — usta qidirish («santexnik kerak»), aks holda — ishchi qidirish («oshpaz kerak»)
  if (NEED.test(norm)) return serviceFromText(norm) ? "find" : "hire";
  return null;
}
