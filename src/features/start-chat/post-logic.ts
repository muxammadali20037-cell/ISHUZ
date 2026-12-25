import { normalizeText } from "@/features/search/understand";
import { parseSalaryRange } from "@/features/post/salary-text";
import { normalizePhone } from "@/lib/format/phone";
import type { QuickOption } from "@/features/find/quick-types";
import type { DraftImage } from "@/features/listing-image/components/listing-image-draft";
import type { PostAnswers, PostChoice, PostExperience, PostForm } from "@/features/find/quick-post-types";
import { WORKER_EXTRA_KEYS, parseWorkerAge, pickWorkerExtras, type WorkerExtraKey, type WorkerExtras, type WorkerGender } from "@/features/post/requirements";

/**
 * Chatning o'zida ishchi e'loni (2026-12-16 dan majburiy — faqat kasb, viloyat, telefon; pastdagi nextPostAsk). Avval (master prompt, 3-bosqich; ega, 2026-11-21: "kasb, viloyat, ism, tajriba — tajriba bormi
 * degan joyiga yozsin"). Savollar bittadan: kasb (yoziladi; guruh bo'lsa — "aynan qaysi biri?" tugmalari) → viloyat
 * (tugmalar) → ism (yoziladi; hisobda bo'lsa so'ralmaydi) → tajriba (yoziladi yoki tugma) → izoh (ixtiyoriy, tayyor
 * variantlar yoki o'z so'zi bilan — 2026-11-22) → telefon (yoziladi, majburiy —
 * 2026-11-17 va 2026-11-21 qarorlari) → tayyor e'lon kartasi va "Joylash". Sof qismlar — mijoz va unit test uchun.
 */

/** Kasbga xos savollar (ega, 2026-11-24: "ishchiga ham", keyin "hamma kasblardan"): katalog — requirements.ts */
export type PostExtraAsk = `post_${WorkerExtraKey}`;
export type PostAsk = "post_profession" | "post_which" | PostExtraAsk | "post_region" | "post_name" | "post_gender" | "post_age" | "post_salary" | "post_experience" | "post_note" | "post_phone";

export const POST_ASKS: readonly PostAsk[] = ["post_profession", "post_which", ...WORKER_EXTRA_KEYS.map((k) => `post_${k}` as const), "post_region", "post_name", "post_gender", "post_age", "post_salary", "post_experience", "post_note", "post_phone"];

/** "post_license" → "license" */
export function postExtraKey(a: PostAsk): WorkerExtraKey | null {
  const k = a.slice(5);
  return (WORKER_EXTRA_KEYS as readonly string[]).includes(k) ? (k as WorkerExtraKey) : null;
}

export function isPostAsk(a: string | null | undefined): a is PostAsk {
  return !!a && (POST_ASKS as readonly string[]).includes(a);
}

/** Yig'ilayotgan e'lon (javoblar bilan to'ladi) */
export interface PostDraft {
  profession: PostChoice | null;
  regionId: string | null;
  districtId: string | null;
  /** viloyat tugmalari (id → nom) */
  regions: QuickOption[];
  firstName: string;
  lastName: string;
  experience: PostExperience | null;
  /** "Izoh" (ega, 2026-11-22) — tartibga keltirilgan bandlar; null — hali so'ralmagan ("Izohsiz" — bo'sh ro'yxat) */
  notes: string[] | null;
  /** "+998901234567" */
  phone: string | null;
  /** kasbga xos javoblar ("C", "yes"…) — birinchi gapdan tushunilgani qayta so'ralmaydi */
  extras: WorkerExtras;
  /** jinsi va yoshi (ega, 2026-11-24: "kanalga jinsi, yoshi kelmayapti") — e'londa birinchi ✅ band */
  gender: WorkerGender | null;
  age: number | null;
  /** kutilayotgan oylik (so'm, ega 2026-12-25: «kutilayotgan maoshni so'ramadi»); null — aytilmagan yoki «Kelishiladi» */
  salary?: number | null;
  /** «O'tkazib yuborish» bosilgan savollar (jinsi, yoshi, maosh) — qayta so'ralmaydi, kartadagi «Qo'shimcha»da qoladi */
  skipped?: PostAsk[];
  /** foydalanuvchining birinchi gapi (kasb keyin tanlansa ham undagi "mashinam bor" olinadi) */
  said: string;
  /**
   * E'lon rasmi — kartalar orasida saqlanadi («Qo'shimcha»dan keyin yangi karta chiqadi): rasm qayta yaratilmaydi, o'z rasmi
   * va «Rasmsiz» yo'qolmaydi. imageTouched — rasm yaratila boshlagan yoki tanlangan (keyingi kartada o'zi boshlanmaydi)
   */
  image?: DraftImage | null;
  imageTouched?: boolean;
}

/** Kasb tanlandi/o'zgardi: shu kasb savollariga gapdan tushunilgan javoblar (boshqa kasbniki tashlanadi) */
export function withProfession(d: PostDraft, profession: PostChoice, text = ""): PostDraft {
  return { ...d, profession, extras: extrasFor(profession, `${d.said} ${text}`) };
}

/** Gapdan va kasb nomining o'zidan ("Piyoda kuryer" → piyoda, "C toifa haydovchi" → C); nomdagisi ustun */
function extrasFor(profession: PostChoice | null, text: string): WorkerExtras {
  const keys = profession?.extraKeys ?? [];
  if (!profession || !keys.length) return {};
  return { ...pickWorkerExtras(text, keys), ...pickWorkerExtras(profession.name, keys) };
}

export function postDraftFromForm(form: PostForm): PostDraft {
  return {
    profession: form.profession,
    regionId: form.regionId,
    districtId: form.districtId,
    regions: form.regions,
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    experience: null,
    notes: null,
    phone: null,
    extras: extrasFor(form.profession, form.text),
    said: form.text,
    gender: null,
    // "28 yoshli haydovchiman" — yosh so'ralmaydi
    age: ageFromSaid(form.text),
    salary: null,
    skipped: [],
  };
}

/**
 * Keyingi savol yoki null — e'lon tayyor (karta ko'rsatiladi). 2026-12-16 (ega: «3 qadam, telefon 100% so'ralsin»): kasb →
 * viloyat → telefon (ism — faqat hisobda bo'lmasa). 2026-12-25 (ega: «nimaga yoshimni, jinsimni, kutilayotgan maoshni
 * so'ramadi»; tanlovi: «har doim so'rasin»): telefondan keyin — jinsi, yoshi, maosh; har birida «O'tkazib yuborish».
 * Kasbga xos savollar, tajriba, izoh — kartadagi «Qo'shimcha» (optionalPostAsks).
 */
export function nextPostAsk(d: PostDraft): Exclude<PostAsk, "post_which"> | null {
  if (!d.profession) return "post_profession";
  if (!d.regionId) return "post_region";
  if (d.firstName.trim().length < 2) return "post_name";
  if (!d.phone) return "post_phone";
  const skipped = d.skipped ?? [];
  if (!d.gender && !skipped.includes("post_gender")) return "post_gender";
  if (!d.age && !skipped.includes("post_age")) return "post_age";
  if (d.salary == null && !skipped.includes("post_salary")) return "post_salary";
  return null;
}

/** E'lon kartasidagi «Qo'shimcha (ixtiyoriy)»: hali javob berilmaganlari — kasbga xoslari avval */
export function optionalPostAsks(d: PostDraft): PostAsk[] {
  if (!d.profession) return [];
  return [
    ...(d.profession.extraKeys ?? []).filter((k) => !d.extras[k]).map((k) => `post_${k}` as const),
    ...(d.experience ? [] : (["post_experience"] as const)),
    ...(d.gender ? [] : (["post_gender"] as const)),
    ...(d.age ? [] : (["post_age"] as const)),
    ...(d.salary != null ? [] : (["post_salary"] as const)),
    ...(d.notes?.length ? [] : (["post_note"] as const)),
  ];
}

/** Tayyor e'lon javoblari (server tekshiradi va joylaydi); to'liq bo'lmasa — null */
export function postAnswers(d: PostDraft): PostAnswers | null {
  if (nextPostAsk(d) || !d.profession || !d.regionId || !d.phone) return null;
  return {
    professionId: d.profession.id,
    firstName: d.firstName.trim().slice(0, 60),
    lastName: d.lastName.trim().slice(0, 60),
    regionId: d.regionId,
    districtId: d.districtId,
    // ixtiyoriy (aytilmagan bo'lsa — e'londa tajriba haqida gap yo'q)
    experience: d.experience,
    phone: d.phone,
    phone2: null,
    notes: d.notes ?? [],
    ...(Object.keys(d.extras).length ? { extras: d.extras } : {}),
    gender: d.gender,
    age: d.age,
    salary: d.salary ?? null,
  };
}

/** jinsi, yoshi, maosh savolida «yo'q», «kerak emas», «o'tkazib yuborish» — o'tkazib yuborish */
const SKIP_ANSWER = /^\s*(?:(?:yo['ʻ’`]?q|yoq|нет|йўқ|skip)(?!\p{L})|kerak\s*emas|керак\s*эмас|не\s*надо|o['ʻ’`]?tkaz|otkaz|пропуст|aytma)/iu;
export function isSkipAnswer(q: string): boolean {
  return SKIP_ANSWER.test(q) || q.trim() === "-";
}

/** kutilayotgan maosh javobi: «3 mln», «4 000 000», «kelishiladi» → son yoki «kelishiladi»; tushunilmasa — null */
export function parseSalaryAnswer(q: string): { salary: number } | { negotiable: true } | null {
  const r = parseSalaryRange(q);
  if (!r) return null;
  if (r.negotiable) return { negotiable: true };
  return r.from != null ? { salary: r.from } : null;
}

/** Birinchi gapdagi yosh ("28 yoshli", "25 yoshdaman") — faqat "yosh" so'zi bilan (boshqa raqamlar emas) */
function ageFromSaid(text: string): number | null {
  const m = /(?:^|[^\d])(\d{2})\s*(?:yosh|ёш|лет|years? old)/iu.exec(text);
  return m ? parseWorkerAge(m[1]!) : null;
}

/** Telefon: "90 123 45 67", "901234567", "+998 90 …", "8 90 …" → "+998901234567"; noto'g'ri — null */
export function parsePhone(text: string): string | null {
  const digits = text.replace(/[^\d+]/g, "");
  // eski yozuv: "8 90 123 45 67"
  const local = /^8\d{9}$/.test(digits) ? digits.slice(1) : digits;
  return normalizePhone(local);
}

const NUMBER_WORDS: Record<string, number> = {
  bir: 1, ikki: 2, uch: 3, "to'rt": 4, tort: 4, besh: 5, olti: 6, yetti: 7, sakkiz: 8, "to'qqiz": 9, toqqiz: 9, "o'n": 10, on: 10,
  odin: 1, odna: 1, dva: 2, dve: 2, tri: 3, chetyre: 4, pyat: 5, one: 1, two: 2, three: 3, four: 4, five: 5,
};

/**
 * Tajriba yozilganidan: "yo'q" → none; "6 oy" → lt1; "2 yil" → 1_3; "5 yildan ko'p" → 3plus. Rus va ingliz tilida ham
 * ("2 года", "нет опыта", "3 years"). Tushunilmasa — null (qayta so'raladi, tugmalar bilan).
 */
export function parseExperience(text: string): PostExperience | null {
  let s = normalizeText(text);
  if (!s) return null;
  if (/(^|\s)(yo'?q|yoq|tajribasiz|tajribam yo'?q|net|net opyta|bez opyta|no|none|no experience)(\s|$)/.test(s)) return "none";
  // so'z bilan yozilgan son ("ikki yil") — raqamga
  s = s.replace(/(^|\s)([a-z']+)(?=\s+(yil|oy|god|let|mesyat|year|month))/g, (m, sp: string, w: string) => (w in NUMBER_WORDS ? `${sp}${NUMBER_WORDS[w]}` : m));
  const m = s.match(/(\d+(?:\.\d+)?)\s*(yil|oy|god|let|mesyat|year|month)?/);
  if (m) {
    const n = Number(m[1]);
    const unit = m[2] ?? "yil";
    const years = unit === "oy" || unit === "mesyat" || unit === "month" ? n / 12 : n;
    if (!Number.isFinite(years)) return null;
    if (years < 1) return "lt1";
    if (years < 3) return "1_3";
    return "3plus";
  }
  if (/(^|\s)(yarim yil|ozgina|biroz|kam|nemnogo|a little)(\s|$)/.test(s)) return "lt1";
  return null;
}

/** "Mening ismim Botir Karimov" → { first: "Botir", last: "Karimov" }; harfdan boshqa narsa bo'lsa — null */
export function parseName(text: string): { first: string; last: string } | null {
  let s = text.replace(/\s+/g, " ").trim().replace(/[.,!?]+$/g, "");
  s = s.replace(/^(salom|assalomu alaykum)[,!]?\s+/i, "");
  s = s.replace(/^(mening\s+)?ismim\s+/i, "").replace(/^(menya zovut|меня зовут|my name is)\s+/i, "").replace(/^men\s+/i, "");
  const words = s.split(" ").filter(Boolean);
  if (!words.length || words.length > 3) return null;
  const ok = (w: string) => /^[\p{L}'’ʻʼ-]{2,40}$/u.test(w);
  if (!words.every(ok)) return null;
  const cap = (w: string) => w.charAt(0).toLocaleUpperCase("uz") + w.slice(1);
  return { first: cap(words[0]!), last: words.slice(1).map(cap).join(" ") };
}

/** Yozilgan viloyat nomi tugmalardan biriga mos kelsa ("toshkent shahri", "samarqand") — o'sha; aks holda null */
export function matchRegion(text: string, regions: QuickOption[]): QuickOption | null {
  const s = normalizeText(text);
  if (s.length < 3) return null;
  const hits = regions.filter((r) => normalizeText(r.label).startsWith(s) || s.startsWith(normalizeText(r.label)));
  return hits.length === 1 ? hits[0]! : null;
}
