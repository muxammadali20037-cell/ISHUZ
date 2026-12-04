import type { Enums } from "@/types/database.types";

/**
 * Kartadagi havolaga yoziladigan "darhol ko'rinish" ma'lumoti (nav-preview.tsx): bosilgan zahoti — server javobini kutmasdan —
 * ochilayotgan sahifaning sarlavha qismi kartadagi ma'lumot bilan chiziladi. Oddiy modul (client emas) — server
 * komponentlaridagi kartalar ham ishlatadi.
 *  - `vacancy` — /jobs/[slug] (2026-12-04, ega: "e'lon kartasini bosib ochishni tezlashtir");
 *  - `listing` — /listing/[id], ishchi e'loni (2026-12-04, ega: "ishchi kartasini ham");
 *  - `candidate` — /workers/[id], ish beruvchi ko'radigan nomzod profili (2026-12-04, ega: "nomzod kartalari").
 */
export interface VacancyPreviewData {
  kind: "vacancy";
  title: string;
  company: string | null;
  place: string | null;
  salaryFrom: number | null;
  salaryTo: number | null;
  salaryType: Enums<"salary_type">;
  negotiable: boolean;
}

export interface ListingPreviewData {
  kind: "listing";
  /** kasb (sahifa sarlavhasi) */
  title: string;
  /** "Anvar A." */
  name: string;
  /** viloyat (sahifadagi odam qatoridagidek) */
  region: string | null;
  /** kutilayotgan maosh (so'm/oy) */
  salary: number | null;
  /** "Hozir ish qidirmoqda" — faqat kartada ham ko'rsatilgan bo'lsa */
  seeking: boolean;
}

export interface CandidatePreviewData {
  kind: "candidate";
  /** "Anvar A." */
  name: string;
  /** sarlavha (kasb yoki soha) */
  title: string | null;
  /** "Tuman, Viloyat" */
  place: string | null;
  /** tajriba darajasi (tayyor matn) */
  experience: string | null;
  avatarUrl: string | null;
  /** "Hozir ish qidirmoqda" — faqat faol holatda (kartadagidek) */
  seeking: boolean;
}

export type NavPreviewData = VacancyPreviewData | ListingPreviewData | CandidatePreviewData;

/** Kartadagi havolaga: `<Link {...vacancyPreviewAttr(...)} />` */
export function vacancyPreviewAttr(p: Omit<VacancyPreviewData, "kind">): { "data-preview": string } {
  return { "data-preview": JSON.stringify({ kind: "vacancy", ...p }) };
}

export function listingPreviewAttr(p: Omit<ListingPreviewData, "kind">): { "data-preview": string } {
  return { "data-preview": JSON.stringify({ kind: "listing", ...p }) };
}

export function candidatePreviewAttr(p: Omit<CandidatePreviewData, "kind">): { "data-preview": string } {
  return { "data-preview": JSON.stringify({ kind: "candidate", ...p }) };
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown) => (typeof v === "string" && v ? v : null);

/** `pathname` — qaysi sahifaga: ma'lumot turi manzilga mos kelmasa (masalan, boshqa sahifaga olib boruvchi karta) — null */
export function parseNavPreview(raw: string | null | undefined, pathname: string): NavPreviewData | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Record<string, unknown>;
    if (p.kind !== "candidate" && (typeof p.title !== "string" || !p.title)) return null;
    if (p.kind === "vacancy" && pathname.startsWith("/jobs/") && typeof p.salaryType === "string") {
      return {
        kind: "vacancy",
        title: p.title as string,
        company: str(p.company),
        place: str(p.place),
        salaryFrom: num(p.salaryFrom),
        salaryTo: num(p.salaryTo),
        salaryType: p.salaryType as Enums<"salary_type">,
        negotiable: p.negotiable === true,
      };
    }
    if (p.kind === "candidate" && pathname.startsWith("/workers/") && typeof p.name === "string" && p.name) {
      const avatar = str(p.avatarUrl);
      return {
        kind: "candidate",
        name: p.name,
        title: str(p.title),
        place: str(p.place),
        experience: str(p.experience),
        // faqat https (yoki ilova ichidagi) rasm manzili — atributdan kelgan matn <img src> ga to'g'ridan-to'g'ri tushmasin
        avatarUrl: avatar && /^(https:\/\/|\/)/.test(avatar) ? avatar : null,
        seeking: p.seeking === true,
      };
    }
    if (p.kind === "listing" && pathname.startsWith("/listing/") && typeof p.name === "string" && p.name) {
      return { kind: "listing", title: p.title as string, name: p.name, region: str(p.region), salary: num(p.salary), seeking: p.seeking === true };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Sahifa JS bo'laklarini oldindan yuklash uchun so'rov belgisi (nav-progress.tsx, sessiyada har tur uchun bir marta): bunday
 * so'rov ko'rishlar soniga qo'shilmaydi (jobs/[slug]/page.tsx) — statistika halol qoladi.
 */
export const VACANCY_WARM_PARAM = "oldindan";
