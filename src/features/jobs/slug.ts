/**
 * Vakansiya manzili: yangilari faqat lotincha (0101, `public.slugify`); kirill — 2026-12-03 gacha yaratilgan eski manzillar,
 * sahifa ularni `vacancy_slug_redirect` orqali yangisiga yo'naltiradi (avval faqat lotin qabul qilinib, ruscha sarlavhali e'lon 404 edi)
 */
export const VACANCY_SLUG_RE = /^[a-z0-9а-яёўқғҳ-]{3,120}$/u;

/** URL'dagi slug (kodlangan bo'lishi mumkin) → bazadagi ko'rinish; ruxsat etilmagan belgi yoki buzilgan kodlash — null */
export function normalizeVacancySlug(raw: string): string | null {
  let slug: string;
  try {
    slug = decodeURIComponent(raw);
  } catch {
    return null;
  }
  slug = slug.toLowerCase();
  return VACANCY_SLUG_RE.test(slug) ? slug : null;
}

/** Manzilda kirill harfi bormi (faqat 0101 dan oldingi eski manzillarda bo'ladi) — foiz-kodlangan bo'lsa ham */
export function isLegacyCyrillicSlug(raw: string): boolean {
  const slug = normalizeVacancySlug(raw);
  return !!slug && /[а-яёўқғҳ]/u.test(slug);
}
