/**
 * Maosh matni → son (zod'siz, brauzerda ham yengil): bot e'lonlari va chatdagi ishchi e'loni (2026-12-25, ega: «kutilayotgan
 * maoshni so'ramadi»). "4 mln", "3-5 mln", "4 000 000", "4.5m", "800 ming", "kelishiladi".
 */
export const NEGOTIABLE = /(kelish|келиш|договор|dogovor|negotia)/i;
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
