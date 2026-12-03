import { slugifyLatin } from "@/lib/slug-latin";

/**
 * Usta e'loni manzili (`/ustalar/<slug>`): sarlavhadan + id'ning 8 belgisi, faqat lotincha (0101: kirill sarlavha ham
 * lotinga o'giriladi — bazadagi `slugify` bilan bir xil). Eski kirill manzillar (2026-12-03 gacha yaratilganlar) bazada
 * `master_slug_history` orqali yangisiga yo'naltiriladi, shuning uchun sahifadagi tekshiruv kirillni ham qabul qiladi.
 */
const SLUG_CHARS = "a-z0-9а-яёўқғҳ";

export function masterSlug(title: string, id: string): string {
  const base = slugifyLatin(title).slice(0, 60).replace(/-+$/g, "");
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
