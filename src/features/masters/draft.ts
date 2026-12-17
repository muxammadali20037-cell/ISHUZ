import { checkRules } from "@/features/moderation/rules";
import { introducesNumbers, keepSalary, mentionedInText, mentionsExperience } from "@/features/post/ai-guard";

/**
 * Usta e'lonini AI bilan tayyorlash (ega, 2026-12-17: master prompt 2-bosqich — "matn yoki ovozdan sarlavha, tavsif, teglar;
 * tasdiqlash / tahrirlash / qayta yozish"). Bu modul sof: AI javobini tekshiradi — faqat foydalanuvchi aytgan faktlar qoladi
 * (tajriba, narx, ish vaqti, ism — matnda bo'lsa), xizmatlar — faqat katalogdan yoki o'zi aytgani; taqiqlangan mazmun — yo'q.
 */
export interface DraftQuestion {
  question: string;
  /** javob variantlari — tavsifga qo'shiladigan tayyor gaplar */
  options: string[];
}

export interface MasterDraft {
  source: "ai" | "dictionary";
  categoryId: string | null;
  services: string[];
  title: string;
  description: string;
  experienceYears: number | null;
  priceFrom: number | null;
  priceTo: number | null;
  workFrom: string | null;
  workTo: string | null;
  regionId: string | null;
  districtId: string | null;
  serviceArea: string | null;
  firstName: string | null;
  questions: DraftQuestion[];
}

/** AI xom javobi (zod sxemasidan) */
export interface AiDraftRaw {
  category: string | null;
  service_keys: string[];
  other_services: string[];
  title: string | null;
  description: string | null;
  experience_years: number | null;
  price_from: number | null;
  price_to: number | null;
  work_from: string | null;
  work_to: string | null;
  service_area: string | null;
  first_name: string | null;
  questions: { question: string; options: string[] }[];
}

const clean = (s: string | null | undefined, max: number) =>
  (s ?? "")
    .replace(/[\u0000-\u0008\u000b-\u001f]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);

const safe = (s: string) => !checkRules({ description: s }).block;

/** "9:00" / "09:00" → "09:00"; matnda soat raqami bo'lmasa — null (AI "ertalabdan kechgacha"ni o'ylab topmasin) */
export function keepHour(v: string | null | undefined, text: string): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((v ?? "").trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const nums = new Set((text.match(/\d+/g) ?? []).map(Number));
  if (!nums.has(h)) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

/** Tajriba yili — matnda tajriba so'zi va o'sha raqam bo'lsa */
export function keepYears(v: number | null | undefined, text: string): number | null {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 60) return null;
  const nums = new Set((text.match(/\d+/g) ?? []).map(Number));
  return mentionsExperience(text) && nums.has(v) ? v : null;
}

/** Foydalanuvchi matni tavsif sifatida (AI bo'lmasa): bosh harf, ortiqcha bo'shliqlarsiz */
export function ownWords(text: string): string {
  const s = clean(text, 1000);
  return s ? s.charAt(0).toLocaleUpperCase("uz") + s.slice(1) : "";
}

export function sanitizeDraft(
  ai: AiDraftRaw,
  text: string,
  ctx: {
    categories: readonly { id: string; slug: string }[];
    /** "tur.xizmat" → xizmat nomi (joriy tilda) */
    serviceName: (categorySlug: string, serviceSlug: string) => string | null;
    fallbackTitle: (categoryId: string, services: string[]) => string;
  },
): Omit<MasterDraft, "regionId" | "districtId" | "source"> {
  const cat = ai.category ? (ctx.categories.find((c) => c.slug === ai.category) ?? null) : null;
  const services: string[] = [];
  if (cat) {
    for (const key of ai.service_keys) {
      const [cs, ss] = key.split(".");
      const n = cs === cat.slug && ss ? ctx.serviceName(cs, ss) : null;
      if (n && !services.includes(n)) services.push(n);
    }
    // katalogda yo'q, lekin ustaning o'zi aytgan xizmat (matnda bo'lsa)
    for (const o of ai.other_services.slice(0, 3)) {
      const v = clean(o, 40);
      if (v.length >= 3 && mentionedInText(v, text) && safe(v) && !services.includes(v)) services.push(v.charAt(0).toLocaleUpperCase("uz") + v.slice(1));
    }
  }
  const title = clean(ai.title, 80);
  const description = clean(ai.description, 1000);
  const okTitle = title.length >= 3 && safe(title) && !introducesNumbers(title, text);
  const okDescription = description.length >= 20 && safe(description) && !introducesNumbers(description, text);
  const priceFrom = keepSalary(ai.price_from, text);
  const priceTo = keepSalary(ai.price_to, text);
  const questions = ai.questions
    .slice(0, 2)
    .map((q) => ({
      question: clean(q.question, 120),
      options: [...new Set(q.options.map((o) => clean(o, 60)).filter((o) => o.length >= 2 && safe(o)))].slice(0, 4),
    }))
    .filter((q) => q.question.length >= 5 && q.options.length >= 2 && safe(q.question));
  const area = clean(ai.service_area, 120);
  return {
    categoryId: cat?.id ?? null,
    services: services.slice(0, 12),
    title: okTitle ? title : cat ? ctx.fallbackTitle(cat.id, services) : "",
    description: okDescription ? description : ownWords(text),
    experienceYears: keepYears(ai.experience_years, text),
    priceFrom,
    priceTo: priceTo !== null && (priceFrom === null || priceTo >= priceFrom) ? priceTo : null,
    workFrom: keepHour(ai.work_from, text),
    workTo: keepHour(ai.work_to, text),
    serviceArea: area.length >= 3 && mentionedInText(area, text) && safe(area) ? area : null,
    firstName: mentionedInText(clean(ai.first_name, 40), text),
    questions,
  };
}
