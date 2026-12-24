import { serviceFromText } from "@/features/masters/trade";

/**
 * Telegram bot orqali e'lon berish — sof mantiq (I/O yo'q, testlanadi). Ega (2026-12-24): «/start bosilishi bilan: ishchi
 * qidiryapman, ish qidiryapman, xizmatimni reklama qilmoqchiman, xizmat qidiryapman… bosqichlarni tushunarli qilib, bot aqlli
 * bo'lsin, odamlar qochmasin».
 *
 * Qochmasin degani: savol bittadan, ko'pi tugma bilan; ma'lum narsa (Telegram raqami, ism, birinchi gapda aytilgan joy va
 * maosh) qayta so'ralmaydi — keyingi savol har doim «birinchi javobsiz savol»; har savolda «2/6» va «⬅️ Orqaga».
 */

export type PostFlow = "vacancy" | "master" | "find" | "worker";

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
  /** tajriba (e'londa yoki «ish haqida»da aytilgan bo'lsa; aytilmasa — talab yo'q) */
  experienceMonths?: 0 | 12 | 36;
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

/** «O'zim haqimda e'lon» (ilovadagi ishchi e'loni kabi; ega, 2026-12-24: «CV deb turmasin, xohlagancha e'lon bersin») */
export type WorkerExperience = "none" | "lt1" | "1_3" | "3plus";

export interface WorkerDraft {
  title: string | null;
  professionNodeId: string | null;
  custom: { text: string; categoryId: string | null } | null;
  regionId: string | null;
  districtId: string | null;
  districtChosen: boolean;
  experience: WorkerExperience | null;
  /** maosh bo'yicha javob berildi (son yoki «kelishiladi» — null) */
  salaryChosen: boolean;
  salary: number | null;
  /** o'zi haqida — o'tkazib yuborilsa "" (qisqa matn o'zi yoziladi) */
  about: string | null;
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

export const emptyWorker = (): WorkerDraft => ({
  title: null,
  professionNodeId: null,
  custom: null,
  regionId: null,
  districtId: null,
  districtChosen: false,
  experience: null,
  salaryChosen: false,
  salary: null,
  about: null,
  firstName: null,
  lastName: null,
  phone: null,
});

export const emptyFind = (): FindDraft => ({ query: null, categorySlug: null, regionSlug: null, regionChosen: false });

export type VacancyStep = "what" | "category" | "region" | "district" | "salary" | "about" | "who" | "org" | "phone" | "review";
export type MasterStep = "what" | "category" | "region" | "district" | "name" | "phone" | "review";
export type FindStep = "what" | "region" | "results";
export type WorkerStep = "what" | "category" | "region" | "district" | "experience" | "salary" | "about" | "name" | "phone" | "review";
export type PostStep = VacancyStep | MasterStep | FindStep | WorkerStep;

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

/** ishchi e'loni: kasb → joy → tajriba → kutilgan maosh → o'zi haqida → ism → telefon (ilovadagi forma tartibi) */
export function nextWorkerStep(d: WorkerDraft, hasDistricts: HasDistricts): WorkerStep {
  if (!d.professionNodeId && !d.custom) return "what";
  if (d.custom && !d.custom.categoryId) return "category";
  if (!d.regionId) return "region";
  if (!d.districtChosen && hasDistricts(d.regionId)) return "district";
  if (!d.experience) return "experience";
  if (!d.salaryChosen) return "salary";
  if (d.about === null) return "about";
  if (!d.firstName) return "name";
  if (!d.phone) return "phone";
  return "review";
}

export function workerSteps(d: WorkerDraft, hasDistricts: HasDistricts, askName: boolean): WorkerStep[] {
  const out: WorkerStep[] = ["what"];
  if (d.custom) out.push("category");
  out.push("region");
  if (!d.regionId || hasDistricts(d.regionId)) out.push("district");
  out.push("experience", "salary", "about");
  if (askName) out.push("name");
  out.push("phone");
  return out;
}

/** kutilgan maosh tugmalari (bitta son, oyiga) */
export const WORKER_SALARY_PRESETS = [2_000_000, 3_000_000, 4_000_000, 5_000_000, 7_000_000, 10_000_000] as const;

/** e'londagi tajriba (oy) → ishchi e'loni darajasi */
export function workerExperienceOf(months: 0 | 12 | 36 | null): WorkerExperience | null {
  return months === null ? null : months === 0 ? "none" : months === 36 ? "3plus" : "1_3";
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

// ---------------------------------------------------------------------------
// «Tayyor e'lonim bor» (ega, 2026-12-24: «o'zini e'loni bo'lsa tashlaydi, tekshiriladi, joylanadi — o'zing tekshirib
// joylaydigan qil»): nusxalab tashlangan e'lon matnidan turi, raqam, maosh va toza tavsif
// ---------------------------------------------------------------------------

const AD_SEEKER = /\b(ish (qidir|izla)|ishga kiraman|ish kerak edi|rezyume|rezume|ishchu rabot|ishu rabot)/;
const AD_VACANCY =
  /\b(vakansiya|ishchi(lar)? kerak|xodim(lar)? kerak|hodim(lar)? kerak|ishga (olinadi|olamiz|qabul|taklif|chaqir|odam)|qabul qilinadi|talablar|oylik|maosh|ish haqi|zarplata|zp\b|trebuet|ish vaqti|ish grafigi|grafik)/;
const AD_SERVICE = /\b(xizmat|buyurtma|kafolat|chaqiruv|arzon narx|uslug|na dom|zakaz)/;

/**
 * Tayyor e'lon turi (normallashtirilgan, lotin): ish izlovchi («ish qidiryapman») → job; vakansiya belgisi (oylik, «… kerak»,
 * «ishga olinadi») → hire; xizmat («xizmatlar», «buyurtma») → ad. «Ishga olinadi» — vakansiya (detectIntent'dagi «ishga olin»
 * ish izlovchi gapi uchun, bu yerda avval tekshiriladi). Tushunilmasa — null (bot so'raydi).
 */
export function classifyAd(norm: string): "hire" | "job" | "ad" | null {
  if (AD_SEEKER.test(norm)) return "job";
  if (AD_VACANCY.test(norm)) return "hire";
  if (AD_SERVICE.test(norm)) return "ad";
  const i = detectIntent(norm);
  return i === "find" ? "ad" : i;
}

const PHONE_IN_TEXT = /(?:\+?\s*998[\s\-().]*)?\(?\d{2}\)?[\s\-.]*\d{3}[\s\-.]*\d{2}[\s\-.]*\d{2}(?!\d)/g;

/** matndagi birinchi O'zbekiston raqami (+998 90 123 45 67, 90-123-45-67, (90) 1234567 …) */
export function phoneInText(text: string): string | null {
  for (const m of text.matchAll(PHONE_IN_TEXT)) {
    const p = parseUzPhone(m[0]);
    if (p) return p;
  }
  return null;
}

const MONEY_LINE = /(mln|million|млн|миллион|ming|минг|тыс|so['ʻ’`]?m|сум|сўм|\bsum\b|oylik|maosh|ish haqi|зарплата|зп|kelish|келиш|договор)/i;
const MONEY_PART =
  /\d[\d\s'’.,]*(?:\s*(?:mln|million|млн|ming|минг|тыс)\.?)?(?:\s*(?:[-–—]|dan|до|gacha)\s*\d[\d\s'’.,]*)?\s*(?:mln|million|млн|миллион|ming|минг|тыс\.?|so['ʻ’`]?m|сум|сўм|\bsum\b)/gi;

/** e'londagi maosh: pul so'zi bor qatordan («💰 Oylik: 4 000 000 so'm», «Maosh 3-5 mln», «kelishiladi») */
export function salaryInText(text: string): ReturnType<typeof parseSalaryRange> {
  for (const line of text.split(/\n/)) {
    if (!MONEY_LINE.test(line)) continue;
    if (NEGOTIABLE.test(line) && !/\d/.test(line)) return { negotiable: true };
    for (const m of line.matchAll(MONEY_PART)) {
      const r = parseSalaryRange(m[0]);
      if (r && !r.negotiable) return r;
    }
    const whole = parseSalaryRange(line.replace(/^[^\d]*?(oylik|maosh|ish haqi|зарплата|зп)\s*:?/i, ""));
    if (whole) return whole;
  }
  return null;
}

/** «Tel: 90 …», «Murojaat uchun 90 …» — yorliq ham raqam bilan birga olib tashlanadi */
const LABELED_PHONE = new RegExp(
  `(?:tel(?:efon)?|тел(?:ефон)?|raqam|murojaat(?: uchun)?|aloqa(?: uchun)?|bog['ʻ’‘\`]?lanish(?: uchun)?|для связи|звоните)\\s*[:.\\-–]?\\s*(?=(?:\\+?\\s*998|\\(?\\d{2}\\)?[\\s\\-.]*\\d{3}))`,
  "gi",
);

const BIZ = "(?:do['ʻ’‘`]?kon|magazin|kafe|restoran|choyxona|oshxona|supermarket|market|salon|klinika|apteka|dorixona|o['ʻ’‘`]?quv markaz|firma|kompaniya|mchj|zavod|fabrika|sexi?|mehmonxona|hotel|avtosalon|avtoservis|servis)";
const QUOTED_ORG = new RegExp(`[«"“]([^»"”\\n]{2,40})[»"”]\\s*${BIZ}`, "i");
const LEGAL_ORG = /[«"“]?([\p{Lu}][\p{L}\d'’ -]{1,30}?)[»"”]?\s+(?:MChJ|OOO|ООО|XK|AJ)\b/u;

/** e'londagi tashkilot nomi: «Baraka» do'koni, "Oila" choyxonasi, Baraka MChJ — topilmasa null (tasodifiy qo'shtirnoq emas) */
export function orgInText(text: string): string | null {
  const q = QUOTED_ORG.exec(text) ?? LEGAL_ORG.exec(text);
  const name = q?.[1]?.replace(/\s+/g, " ").trim();
  return name && name.length >= 2 ? name.slice(0, 60) : null;
}

const LABEL_ONLY =
  /^(tel(efon)?|telefon raqam|raqam|telegram|telegramm|tg|instagram|телеграм|aloqa|aloqa uchun|murojaat( uchun)?|bog'lanish( uchun)?|kontakt(lar)?|admin|manzil uchun|тел(ефон)?|контакт(ы)?|для связи|звонить|связь)\s*[:\-–]?$/i;

/**
 * Tavsifga: havolalar, @manzillar, #teglar va raqamlar olib tashlanadi (raqam alohida maydonda, kanalda ham shu ko'rinadi),
 * faqat «Tel:» qolgan qatorlar tushadi; qolgan matn o'zgarmaydi.
 */
export function cleanAdText(text: string): string {
  const lines = text
    .replace(/\r/g, "")
    .replace(/https?:\/\/\S+|\bt\.me\/\S+|\bwww\.\S+/gi, "")
    .replace(LABELED_PHONE, "")
    .replace(PHONE_IN_TEXT, "")
    .replace(/(^|[\s(])@[A-Za-z0-9_]{4,}/g, "$1")
    .replace(/#[\p{L}\d_]+/gu, "")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .filter((l) => {
      const bare = l.replace(/[^\p{L}\p{N}'ʻ’`:\- ]/gu, "").trim();
      return bare.length > 0 && !LABEL_ONLY.test(bare);
    });
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").slice(0, 2000).trim();
}

/**
 * Tajriba talabi matndan: «tajriba 3 yildan» → 36, «tajribali», «tajriba 1 yil», «опыт» → 12, «tajriba shart emas» → 0.
 * Aytilmagan — null (saytdagi kabi talab yo'q). «Tajriba kerak emas» deb yolg'on ko'rsatilmasin (ega: tajribali sotuvchi).
 */
export function experienceInText(text: string): 0 | 12 | 36 | null {
  const t = text.toLowerCase().replace(/[ʻ’‘`]/g, "'");
  if (/tajriba(siz| shart emas| talab qilinmaydi| kerak emas| muhim emas)|без опыта|опыт не (нужен|обязателен)/.test(t)) return 0;
  const years = /(?:tajriba|staj|опыт|стаж)[^\d\n]{0,25}(\d{1,2})\s*(?:-\s*\d{1,2}\s*)?(yil|год|лет)/.exec(t) ?? /(\d{1,2})\s*(?:yil|год|лет)[^\n]{0,12}(?:tajriba|staj|опыт|стаж)/.exec(t);
  if (years) return Number(years[1]) >= 3 ? 36 : 12;
  if (/tajribali|tajriba(si)? (bor|talab|kerak|bo'lishi|shart)|опыт(ом)? работы|с опытом|опыт обязателен/.test(t)) return 12;
  return null;
}
