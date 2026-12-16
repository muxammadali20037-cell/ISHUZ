import { normalizeText } from "@/features/search/understand";
import { FILLER, understandMasterQuery } from "./understand";

/**
 * «Qanday xizmat ko'rsatasiz?» — yozayotganda mos variantlar (ega, 2026-12-16: "qanaqa qilib qidiradi, qanaqa topadi,
 * tushunmaydi hech kim"). Faqat kategoriya emas, ANIQ XIZMATLAR bo'yicha ham: "print" → «Printer ta'miri» (Kompyuter va
 * orgtexnika), "gilam" → «Gilam yuvish» (Tozalash). Lotin/kirill/rus (normalizeText), qo'shimchalar ("printerni") va 1 harf
 * xato. Sof funksiya (mijozda ishlaydi, testlanadi).
 */
export interface SuggestEntry {
  slug: string;
  /** kategoriya nomi (joriy tilda) */
  name: string;
  /** shu kategoriyadagi xizmatlar (joriy tilda) */
  services: readonly string[];
}

export interface Suggestion {
  slug: string;
  /** aniq xizmat (null — kategoriyaning o'zi) */
  service: string | null;
}

const clean = (s: string) => normalizeText(s).replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();

function near(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const ra = a.slice(i + 1);
  const rb = b.slice(i + 1);
  return ra === rb || a.slice(i) === rb || ra === b.slice(i);
}

/** so'rov so'zi (q) yorliq so'ziga (w) qanchalik mos: to'liq, yozilayotgan boshi, qo'shimcha bilan, 1 harf xato */
function wordScore(q: string, w: string): number {
  if (q === w) return 3;
  if (q.length >= 2 && w.startsWith(q)) return 2.5;
  if (w.length >= 4 && q.startsWith(w)) return 2;
  if (q.length >= 5 && w.length >= 5 && near(q, w.slice(0, q.length + 1))) return 1;
  return 0;
}

/** yorliq barcha so'rov so'zlarini qamraydimi — har so'z uchun eng yaxshi moslik yig'indisi (bittasi ham mos kelmasa — 0) */
function labelScore(words: string[], label: string): number {
  const lw = clean(label).split(" ").filter(Boolean);
  let total = 0;
  for (const q of words) {
    const best = Math.max(0, ...lw.map((w) => wordScore(q, w)));
    if (!best) return 0;
    total += best;
  }
  return total + (clean(label).startsWith(words.join(" ")) ? 0.5 : 0);
}

export function suggestServices(query: string, entries: readonly SuggestEntry[], limit = 8): Suggestion[] {
  const q = clean(query);
  if (q.length < 2) return [];
  const words = q.split(" ").filter((w) => w.length >= 2 && !FILLER.has(w));
  const found: { s: Suggestion; score: number }[] = [];
  // kalit so'zlar bo'yicha tur ("ketring", "santexnikman", "сантехник") — yorliqda bo'lmasa ham; shu turdagi xizmatlar oldinroq
  const guess = understandMasterQuery(query, entries.map((e) => e.slug)).category;
  if (words.length) {
    for (const e of entries) {
      for (const service of e.services) {
        const sc = labelScore(words, service);
        if (sc > 0) found.push({ s: { slug: e.slug, service }, score: sc + 0.25 + (e.slug === guess ? 1 : 0) });
      }
      const sc = labelScore(words, e.name);
      if (sc > 0) found.push({ s: { slug: e.slug, service: null }, score: sc });
    }
  }
  if (guess && !found.some((f) => f.s.slug === guess && f.s.service === null)) found.push({ s: { slug: guess, service: null }, score: 1.1 });
  const seen = new Set<string>();
  return found
    .sort((a, b) => b.score - a.score)
    .filter((f) => {
      const k = `${f.s.slug}|${f.s.service ?? ""}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, limit)
    .map((f) => f.s);
}
