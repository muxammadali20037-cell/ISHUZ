import { normalizePhone } from "@/lib/format/phone";
import { parseMoney } from "./money";
import { EXTRA_KEYS, hoursRelevant, scheduleRelevant, type ExtraKey } from "./requirements";
import type { VacancyDraft } from "./types";

/**
 * "AI bilan oson joylash" (ish beruvchi, 2026-11-16). 2026-12-19 (ega: «har bir narsani ketma-ket so'rasin, hammasini;
 * bitta oynaga tiqib qo'ysak keksalar, telefonni tushunmaydiganlar chalg'ib ketarkan»; tanlovi: «hammasi bittadan»):
 *   har ekranda BITTA savol, hammasi so'raladi, shu tartibda — kasb → kasbga xos savollar → viloyat → tuman → maosh →
 *   ish grafigi → ish vaqti → tajriba → jinsi → yoshi → kim ish beradi → ism/nomi → izoh → telefon → tekshirish va joylash.
 *   Kerak bo'lmagan savol so'ralmaydi (masofaviy ishda tuman, smenali ishda ish vaqti…). Birinchi gapda aytilgani
 *   («Chilonzorda oshpaz kerak, 5 mln») o'z savolida oldindan belgilangan turadi — lekin baribir ko'rsatiladi va tasdiqlanadi.
 * Qaysi savol navbatda ekanini shu sof funksiyalar hal qiladi (komponent ham, testlar ham shundan foydalanadi).
 */
const HEAD = ["profession"] as const;
const MIDDLE = ["region", "district", "salary", "schedule", "hours", "experience", "gender", "age"] as const;
const TAIL = ["employerType", "orgName", "notes", "phone"] as const;
/** faqat tekshirish ekranidan ochiladi (e'lon matni) */
const EDIT_ONLY = ["description"] as const;
/** Kasbga xos savol ("x_license", "x_venue"…) — katalog: requirements.ts */
export type ExtraStep = `x_${ExtraKey}`;
export type GuideStep = (typeof HEAD)[number] | ExtraStep | (typeof MIDDLE)[number] | (typeof TAIL)[number] | (typeof EDIT_ONLY)[number];

/**
 * Savollar tartibi: kasb, darhol shu kasbga xoslari (ular keyingilarini o'zgartiradi: IT «masofadan» — joy masofaviy, usta
 * «bir martalik» — grafik va ish vaqti kerak emas), keyin umumiylari, oxirida — kim beradi, izoh, telefon
 */
export function guideFlow(keys: readonly ExtraKey[]): GuideStep[] {
  return [...HEAD, ...keys.map((k) => `x_${k}` as const), ...MIDDLE, ...TAIL];
}
/** Hamma mumkin bo'lgan savollar */
export const GUIDE_STEPS: readonly GuideStep[] = [...guideFlow(EXTRA_KEYS), ...EDIT_ONLY];

/** Savol ko'rsatildi va javob olindi ("Farqi yo'q" ham javob) */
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

/** Javob to'g'rimi (savol berilgan-berilmaganidan qat'i nazar) */
function valid(step: GuideStep, d: View): boolean {
  const x = extraKeyOf(step);
  if (x) return !!d.extras?.[x];
  switch (step) {
    case "profession":
      return !!(d.profession || d.custom);
    case "region":
      return placeKnown(d);
    case "district":
      return d.place.districtChosen;
    case "salary":
      return salaryKnown(d);
    case "hours":
      return d.hours !== undefined;
    case "gender":
      return d.gender !== undefined;
    case "age":
      return d.age !== undefined;
    case "employerType":
      return !!d.employerType;
    case "orgName":
      return d.orgName.trim().length >= 2;
    case "phone":
      return !!normalizePhone(d.phone);
    case "description":
      return d.description.trim().length >= 10;
    default:
      // ish kunlari ("Farqi yo'q" — bo'sh), tajriba (sukut: shart emas), izoh (bo'sh bo'lishi mumkin)
      return true;
  }
}

/** Shu savol o'tildi: kerak emas yoki ko'rsatilib, to'g'ri javob olingan */
export function guideAnswered(step: GuideStep, d: View, asked: GuideAsked, keys: readonly ExtraKey[] = []): boolean {
  if (!guideRelevant(step, d, keys)) return true;
  return asked.has(step) && valid(step, d);
}

/** Navbatdagi savol; hammasi o'tilgan bo'lsa — null (tekshirish va joylash) */
export function nextGuideStep(d: View, asked: GuideAsked, keys: readonly ExtraKey[] = []): GuideStep | null {
  return guideFlow(keys).find((s) => !guideAnswered(s, d, asked, keys)) ?? null;
}

/** Jarayon: shu e'lon uchun kerakli savollardan nechtasi o'tildi (tepadagi «3-savol, jami 12 ta» va chiziq) */
export function guideProgress(d: View, asked: GuideAsked, keys: readonly ExtraKey[] = []): { done: number; total: number } {
  const flow = guideFlow(keys).filter((s) => guideRelevant(s, d, keys));
  return { done: flow.filter((s) => guideAnswered(s, d, asked, keys)).length, total: flow.length };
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
