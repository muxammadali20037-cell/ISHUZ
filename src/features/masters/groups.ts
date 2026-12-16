/**
 * Xizmat turlari guruhlari (ega, 2026-12-16: "tushunarli qilib, ketma-ketlikda hammasini joy-joyida"): 26 ta tur bitta uzun
 * ro'yxat emas — mavzu bo'yicha guruhlar (nomlari — masters.groups.<kalit>). Guruhga kirmagan yangi tur — «Boshqa»da.
 */
export const MASTER_GROUPS: readonly { key: string; slugs: readonly string[] }[] = [
  { key: "build", slugs: ["repair", "painter", "builder", "plumber", "electric", "welder", "locksmith", "furniture"] },
  { key: "tech", slugs: ["ac", "appliance", "computer", "auto"] },
  { key: "home", slugs: ["cleaning", "garden", "care", "tailor"] },
  { key: "move", slugs: ["moving", "transport"] },
  { key: "events", slugs: ["catering", "events", "photo"] },
  { key: "beauty", slugs: ["beauty", "tutor"] },
  { key: "pro", slugs: ["digital", "business"] },
  { key: "other", slugs: ["other"] },
];

/** Kategoriyalarni guruhlarga ajratadi (guruh ichida — MASTER_GROUPS tartibida; bo'sh guruh tashlanadi) */
export function groupCategories<T extends { slug: string }>(categories: readonly T[]): { key: string; items: T[] }[] {
  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  const used = new Set<string>();
  const groups = MASTER_GROUPS.map((g) => {
    const items = g.slugs.map((s) => bySlug.get(s)).filter((c): c is T => !!c);
    items.forEach((c) => used.add(c.slug));
    return { key: g.key, items };
  });
  const rest = categories.filter((c) => !used.has(c.slug));
  if (rest.length) {
    const other = groups.find((g) => g.key === "other")!;
    other.items = [...rest, ...other.items];
  }
  return groups.filter((g) => g.items.length);
}
