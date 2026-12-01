/**
 * Soha va hudud ro'yxat sahifalari (/jobs?category=…, /jobs?region=…) — Google uchun.
 * Bo'sh sahifa (0 ta e'lon) sitemap'ga kirmaydi va noindex: Google bo'sh sahifalarni sifatsiz deb biladi.
 * Hudud filtri masofaviy e'lonlarni ham ko'rsatadi (search_vacancies_v2: `v.region_id = p_region_id or v.is_remote`).
 */

export interface ListingVacancy {
  category_id: string | null;
  region_id: string | null;
  is_remote: boolean | null;
  profession_node_id?: string | null;
}

/**
 * Kasb sahifasi (/jobs?category=…&profession=…) faqat shuncha faol e'lon bo'lganda alohida indekslanadi; kamida —
 * canonical soha sahifasiga (bitta e'lonli kasb sahifasi vakansiya sahifasining takrori, Google uchun juda bo'sh).
 */
export const PROFESSION_PAGE_MIN = 3;

export interface ProfessionRef {
  id: string;
  slug: string;
  category_id: string;
}

export interface ListingRef {
  id: string;
  slug: string;
}

/** Kamida bitta faol e'loni bor soha va hudud slug'lari (tartib — ma'lumotnoma tartibida) */
export function listingSlugsWithJobs(
  vacancies: ListingVacancy[],
  categories: ListingRef[],
  regions: ListingRef[],
): { categories: string[]; regions: string[] } {
  const categoryIds = new Set(vacancies.map((v) => v.category_id).filter(Boolean));
  const regionIds = new Set(vacancies.map((v) => v.region_id).filter(Boolean));
  const anyRemote = vacancies.some((v) => v.is_remote);
  return {
    categories: categories.filter((c) => categoryIds.has(c.id)).map((c) => c.slug),
    regions: regions.filter((r) => anyRemote || regionIds.has(r.id)).map((r) => r.slug),
  };
}

/**
 * Sitemap uchun kasb sahifalari: kasbning o'zida (aynan shu tugun) kamida `min` ta faol e'lon. Qidiruv kasb sahifasida
 * ichki kasblarni ham ko'rsatadi, shuning uchun bu ro'yxatdagi har sahifa metadata'da ham indekslanadi.
 */
export function professionPagesWithJobs(
  vacancies: ListingVacancy[],
  nodes: ProfessionRef[],
  categories: ListingRef[],
  min = PROFESSION_PAGE_MIN,
): { category: string; profession: string }[] {
  const counts = new Map<string, number>();
  for (const v of vacancies) if (v.profession_node_id) counts.set(v.profession_node_id, (counts.get(v.profession_node_id) ?? 0) + 1);
  const categorySlug = new Map(categories.map((c) => [c.id, c.slug]));
  return nodes
    .filter((n) => (counts.get(n.id) ?? 0) >= min && categorySlug.has(n.category_id))
    .map((n) => ({ category: categorySlug.get(n.category_id)!, profession: n.slug }));
}

/** Tavsif uchun e'lon nomlari: takrorsiz (katta-kichik harfsiz), qisqartirilgan, ko'pi bilan `max` ta */
export function listingExamples(titles: string[], max = 3, maxLength = 40): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of titles) {
    const title = raw.replace(/\s+/g, " ").trim();
    if (!title) continue;
    const key = title.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(title.length > maxLength ? `${title.slice(0, maxLength - 1).trimEnd()}…` : title);
    if (out.length >= max) break;
  }
  return out;
}
