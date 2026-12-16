import { normalizePhone } from "@/lib/format/phone";
import { parseMoney } from "./money";
import { EXTRA_KEYS, hoursRelevant, scheduleRelevant, type ExtraKey } from "./requirements";
import type { VacancyDraft } from "./types";

/**
 * "AI bilan oson joylash" (ish beruvchi, 2026-11-16). 2026-12-16 (ega: "vakansiya joylash qiyin… chalkashliklar ko'p —
 * qisqartirish, soddalashtirish kerak"; tanlovi: «3 qadam, telefon 100% so'ralsin, qolgani ixtiyoriy»):
 *   MAJBURIY — 3 qadam: 1) kim kerak (kasb), 2) qayerda va qancha (joy + maosh bitta ekranda), 3) telefon (profilda bo'lsa
 *   ham tasdiqlanadi). Keyin — tekshirish va joylash.
 *   IXTIYORIY — tekshirish ekranidagi «Qo'shimcha»: kasbga xos savollar, grafik, ish vaqti, jinsi, yoshi, tajriba, ish beruvchi,
 *   izoh. Bosilsa — o'sha savol, javobdan keyin yana tekshirish ekrani.
 * Qaysi savol navbatda ekanini shu sof funksiyalar hal qiladi (komponent ham, testlar ham shundan foydalanadi).
 */
const REQUIRED = ["profession", "where", "phone"] as const;
/** tekshirish ekranidan ochiladigan (ixtiyoriy) savollar; region/district/salary/description — "Joy"/"Matn"ni o'zgartirish uchun */
const OPTIONAL = ["schedule", "hours", "gender", "age", "experience", "employerType", "orgName", "notes"] as const;
const EDIT_ONLY = ["region", "district", "salary", "description"] as const;
/** Kasbga xos savol ("x_license", "x_venue"…) — katalog: requirements.ts */
export type ExtraStep = `x_${ExtraKey}`;
export type GuideStep = (typeof REQUIRED)[number] | ExtraStep | (typeof OPTIONAL)[number] | (typeof EDIT_ONLY)[number];

/** Majburiy savollar tartibi */
export const REQUIRED_STEPS: readonly GuideStep[] = REQUIRED;
/** Tekshirish ekranidagi ixtiyoriy savollar: kasbga xoslari (katalog tartibida), keyin umumiylari */
export function optionalSteps(keys: readonly ExtraKey[]): GuideStep[] {
  return [...keys.map((k) => `x_${k}` as const), ...OPTIONAL];
}
/** Hamma mumkin bo'lgan savollar */
export const GUIDE_STEPS: readonly GuideStep[] = [...REQUIRED, ...optionalSteps(EXTRA_KEYS), ...EDIT_ONLY];

/** Savol berildi va javob olindi (ixtiyoriy savollar uchun: "farqi yo'q" ham javob) */
export type GuideAsked = ReadonlySet<GuideStep>;

type View = Pick<
  VacancyDraft,
  | "profession"
  | "custom"
  | "place"
  | "salaryFrom"
  | "salaryTo"
  | "negotiable"
  | "schedule"
  | "employerType"
  | "orgName"
  | "phone"
  | "description"
  | "gender"
  | "age"
  | "hours"
  | "extras"
>;

/** "x_license" → "license" (kasbga xos savol kaliti) */
export function extraKeyOf(step: GuideStep): ExtraKey | null {
  return step.startsWith("x_") ? (step.slice(2) as ExtraKey) : null;
}

/** Shu savol bu e'lon uchun kerakmi (kasbga va oldingi javoblarga qarab) */
export function guideRelevant(step: GuideStep, d: View, keys: readonly ExtraKey[]): boolean {
  const x = extraKeyOf(step);
  if (x) return keys.includes(x) && !(x === "format" && d.place.remote);
  if (step === "schedule") return scheduleRelevant(d);
  if (step === "hours") return hoursRelevant({ remote: d.place.remote, extras: d.extras, schedule: d.schedule });
  if (step === "district") return !d.place.remote && !!d.place.regionId;
  return true;
}

const placeKnown = (d: View) => d.place.remote || !!d.place.regionId;
const salaryKnown = (d: View) => d.negotiable || parseMoney(d.salaryFrom) !== null || parseMoney(d.salaryTo) !== null;

/** Shu savolga javob bormi (kerak bo'lmagan savol — javob berilgan hisoblanadi) */
export function guideAnswered(step: GuideStep, d: View, asked: GuideAsked, keys: readonly ExtraKey[] = []): boolean {
  if (!guideRelevant(step, d, keys)) return true;
  const x = extraKeyOf(step);
  if (x) return !!d.extras?.[x];
  switch (step) {
    case "profession":
      return !!(d.profession || d.custom);
    case "where":
      // joy (viloyat yoki masofaviy) va maosh (yoki "Kelishiladi"); tuman — ixtiyoriy. «Davom etish» bilan tasdiqlanadi
      // (tanlagan zahoti keyingi savolga o'tib ketmaydi); gapda ikkalasi aytilgan bo'lsa — so'ralmaydi (asked'ga qo'shiladi)
      return asked.has("where") && placeKnown(d) && salaryKnown(d);
    case "region":
      return placeKnown(d);
    case "district":
      return d.place.districtChosen;
    case "salary":
      return salaryKnown(d);
    case "phone":
      // ega (2026-12-16): "telefon nomer 100% so'ralsin, bo'lsa bo'lmasa profilda" — profildagisi ham bir marta tasdiqlanadi
      return asked.has("phone") && !!normalizePhone(d.phone);
    case "schedule":
      return !!d.schedule || asked.has("schedule");
    case "hours":
      return d.hours !== undefined;
    case "gender":
      return d.gender !== undefined;
    case "age":
      return d.age !== undefined;
    case "experience":
      return asked.has("experience");
    case "employerType":
      return !!d.employerType;
    case "orgName":
      return d.orgName.trim().length >= 2;
    case "notes":
      return asked.has("notes");
    case "description":
      return d.description.trim().length >= 10;
    default:
      return true;
  }
}

/** Keyingi MAJBURIY savol; hammasi bor bo'lsa — null (tekshirish va joylash) */
export function nextGuideStep(d: View, asked: GuideAsked): GuideStep | null {
  return REQUIRED.find((s) => !guideAnswered(s, d, asked)) ?? null;
}

/** Jarayon: 3 qadamdan nechtasi tayyor (tepadagi chiziq uchun) */
export function guideProgress(d: View, asked: GuideAsked): { done: number; total: number } {
  return { done: REQUIRED.filter((s) => guideAnswered(s, d, asked)).length, total: REQUIRED.length };
}

/** Maosh variantlari (so'm): oylik va kunlik. Bu bozor statistikasi emas — tez tanlash uchun yaxlit summalar */
export const SALARY_PRESETS = {
  monthly: [2_000_000, 3_000_000, 4_000_000, 5_000_000, 6_000_000, 8_000_000],
  daily: [100_000, 150_000, 200_000, 250_000, 300_000, 400_000],
} as const;

/**
 * AI yo'q bo'lsa (yoki matn bermasa) — e'lon matni yig'ilgan javoblardan: foydalanuvchining o'z gapi (bo'lsa) va qisqa faktlar.
 * Hech narsa qo'shib to'qilmaydi: faqat tanlangan narsalar.
 */
export function composeDescription(parts: { sentence: string; need: string; place: string | null; schedule: string | null; experience: string | null }): string {
  const own = parts.sentence.replace(/\s+/g, " ").trim();
  const first = own.length >= 15 ? sentenceCase(own) : parts.need;
  return [first, parts.place, parts.schedule, parts.experience].filter((x): x is string => !!x && x.trim().length > 0).join("\n");
}

function sentenceCase(s: string): string {
  const t = s.charAt(0).toLocaleUpperCase() + s.slice(1);
  return /[.!?…]$/.test(t) ? t : `${t}.`;
}
