/**
 * Usta e'loni manzili (`/ustalar/<slug>`): sarlavhadan + id'ning 8 belgisi. Kirill sarlavhalar kirillcha qoladi
 * (o'zbek kirill va rus: а-я, ё, ў, қ, ғ, ҳ) — shuning uchun sahifadagi tekshiruv ham shu alifboni qabul qilishi kerak.
 * Avval tekshiruv faqat lotin edi va kirill nomli e'lonlar 404 berardi (prod 2026-11-30: 7 ta faol e'londan 3 tasi).
 */
const SLUG_CHARS = "a-z0-9а-яёўқғҳ";

export function masterSlug(title: string, id: string): string {
  const base = title
    .toLowerCase()
    .replace(/[ʻʼ'’`]/g, "")
    .replace(new RegExp(`[^${SLUG_CHARS}]+`, "giu"), "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return `${base || "usta"}-${id.slice(0, 8)}`;
}

const MASTER_SLUG_RE = new RegExp(`^[${SLUG_CHARS}-]{3,140}$`, "u");

/** Slug to'g'ri ko'rinishdami (keraksiz so'rov va g'alati kirishni to'xtatish uchun) */
export function isMasterSlug(slug: string): boolean {
  return MASTER_SLUG_RE.test(slug);
}

/**
 * Sahifa parametri → bazadagi slug. Next.js `params` ni foiz-kodlangan holda beradi (`%D0%BA…`), shuning uchun
 * avval dekodlanadi (vakansiyalarda ham shunday: `normalizeVacancySlug`). Noto'g'ri bo'lsa — null (404).
 */
export function normalizeMasterSlug(raw: string): string | null {
  let slug: string;
  try {
    slug = decodeURIComponent(raw);
  } catch {
    return null;
  }
  slug = slug.toLowerCase();
  return isMasterSlug(slug) ? slug : null;
}
