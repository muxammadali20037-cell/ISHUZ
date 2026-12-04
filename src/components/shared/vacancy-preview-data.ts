import type { Enums } from "@/types/database.types";

/**
 * E'lon kartasidagi havolaga yoziladigan "darhol ko'rinish" ma'lumoti (vacancy-preview.tsx). Oddiy modul (client emas) —
 * server komponentlaridagi kartalar ham ishlatadi.
 */
export interface VacancyPreviewData {
  title: string;
  company: string | null;
  place: string | null;
  salaryFrom: number | null;
  salaryTo: number | null;
  salaryType: Enums<"salary_type">;
  negotiable: boolean;
}

/** Kartadagi havolaga: `<Link {...vacancyPreviewAttr(...)} />` */
export function vacancyPreviewAttr(p: VacancyPreviewData): { "data-preview": string } {
  return { "data-preview": JSON.stringify(p) };
}

export function parseVacancyPreview(raw: string | null | undefined): VacancyPreviewData | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<VacancyPreviewData>;
    if (typeof p.title !== "string" || !p.title || typeof p.salaryType !== "string") return null;
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    const str = (v: unknown) => (typeof v === "string" && v ? v : null);
    return {
      title: p.title,
      company: str(p.company),
      place: str(p.place),
      salaryFrom: num(p.salaryFrom),
      salaryTo: num(p.salaryTo),
      salaryType: p.salaryType,
      negotiable: p.negotiable === true,
    };
  } catch {
    return null;
  }
}


/**
 * Vakansiya sahifasining JS bo'laklarini oldindan yuklash uchun so'rov belgisi (nav-progress.tsx, sessiyada bir marta): bunday
 * so'rov ko'rishlar soniga qo'shilmaydi (jobs/[slug]/page.tsx) — statistika halol qoladi.
 */
export const VACANCY_WARM_PARAM = "oldindan";
