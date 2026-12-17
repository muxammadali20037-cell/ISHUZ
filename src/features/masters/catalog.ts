import { normalizeText } from "@/features/search/understand";
import type { Enums, Tables } from "@/types/database.types";
import { FILLER, wordHit } from "./understand";

/**
 * Xizmatlar katalogi (0111; ega, 2026-12-17: master prompt — 16 bo'lim, ~250 xizmat): bo'lim → tur → aniq xizmat.
 * Bitta manba — baza (admin o'zgartiradi). Bu modul sof (mijozda ham ishlaydi): yozilgan gapdan aniq xizmatni topish
 * (lug'at — AI'siz, tez), vaqt va shoshilinchlik, qidiruv so'zlari, tibbiy belgisi.
 */
export type ServiceFrequency = Enums<"service_frequency">;
export type CatalogGroup = Pick<Tables<"master_groups">, "id" | "slug" | "name_uz" | "name_ru" | "name_en" | "name_oz" | "icon" | "sort_order">;
export type CatalogService = Pick<
  Tables<"master_services">,
  "id" | "category_id" | "slug" | "name_uz" | "name_ru" | "name_en" | "name_oz" | "synonyms" | "frequency" | "licensed" | "sort_order"
>;

const clean = (s: string) =>
  normalizeText(s)
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** ibora so'zlari (ma'nosiz so'zlarsiz) */
function phraseWords(p: string): string[] {
  return clean(p)
    .split(" ")
    .filter((w) => w.length >= 3 && !FILLER.has(w));
}

/** Ko'p xizmatda uchraydigan umumiy so'zlar ("ta'mirlash", "o'rnatish", "tozalash") — yolg'iz o'zi aniq xizmatni bildirmaydi */
const genericCache = new WeakMap<readonly CatalogService[], Set<string>>();
function genericWords(services: readonly CatalogService[]): Set<string> {
  const hit = genericCache.get(services);
  if (hit) return hit;
  const df = new Map<string, number>();
  for (const s of services) {
    const words = new Set([s.name_uz, s.name_ru, s.name_en, ...s.synonyms].flatMap(phraseWords));
    for (const w of words) df.set(w, (df.get(w) ?? 0) + 1);
  }
  const out = new Set([...df].filter(([, n]) => n >= 6).map(([w]) => w));
  genericCache.set(services, out);
  return out;
}

export interface ServiceMatch {
  service: CatalogService;
  score: number;
  /** aniq so'z mos keldi (faqat umumiy so'z emas) va ibora yarmidan ko'pi qamraldi */
  sure: boolean;
  /** eng yaxshi iboraning qamralgan qismi (0..1) va harf xatosisiz moslik bormi */
  cover: number;
  strong: boolean;
}

/** Yozilgan gap → eng mos xizmatlar (nomlari 3 tilda va sinonimlari bo'yicha; qo'shimcha va 1–2 harf xatosi bilan) */
export function matchServices(text: string, services: readonly CatalogService[], limit = 3): ServiceMatch[] {
  const words = clean(text)
    .split(" ")
    .filter((w) => w.length >= 2 && !FILLER.has(w));
  if (!words.length) return [];
  const generic = genericWords(services);
  // so'rovdagi umumiy so'z ("ta'mirlash", "tozalash") — sinonimdagi qisqa shakliga ("ta'mir") mos kelsa ham aniq emas
  const genericQuery = new Set(words.filter((w) => [...generic].some((g) => wordHit(w, g) >= 2.5)));
  const out: ServiceMatch[] = [];
  for (const s of services) {
    let best: { score: number; sure: boolean; cover: number; strong: boolean } | null = null;
    for (const p of [s.name_uz, s.name_ru, s.name_en, ...s.synonyms]) {
      const pw = phraseWords(p);
      if (!pw.length) continue;
      let matched = 0;
      let strength = 0;
      let specific = false;
      let strong = false;
      for (const k of pw) {
        let h = 0;
        let by = "";
        for (const w of words) {
          const x = wordHit(w, k);
          if (x > h) {
            h = x;
            by = w;
          }
        }
        if (h >= 1.5) {
          matched++;
          strength += h;
          if (h >= 2) strong = true;
          // aniq: umumiy bo'lmagan so'z, harf xatosisiz (imlo farqi — "salom" ≠ "salon")
          if (h >= 2 && !generic.has(k) && !genericQuery.has(by)) specific = true;
        }
      }
      if (!matched) continue;
      const frac = matched / pw.length;
      let score = frac * 2 + matched * 0.6 + (strength / matched) * 0.2;
      if (!specific) score *= 0.3;
      // bitta so'z — faqat ibora to'liq aytilsa ("kran"); ko'p so'zli iboraning yarmi — kamida 2 so'z bilan
      const sure = specific && (frac >= 0.99 || (frac >= 0.5 && matched >= 2));
      if (!best || score > best.score) best = { score, sure, cover: frac, strong };
    }
    if (best) out.push({ service: s, score: Math.round(best.score * 100) / 100, sure: best.sure, cover: best.cover, strong: best.strong });
  }
  return out.sort((a, b) => b.score - a.score || a.service.sort_order - b.service.sort_order).slice(0, limit);
}

export interface DictionaryResult {
  /** aniq xizmat (null — faqat tur yoki hech narsa) */
  service: CatalogService | null;
  /** tur (slug) */
  category: string | null;
  /** lug'at ishonchi: aniq xizmat so'zi topildi */
  sure: boolean;
}

/**
 * Lug'at (AI'siz): aniq xizmat so'zi bo'lsa — o'sha xizmat; bo'lmasa tur kalit so'zlari (understandMasterQuery) va shu
 * turdagi eng mos xizmat (boshqalaridan aniq oldinda bo'lsa). Tur ham topilmasa — null (AI yoki aniqlovchi savol).
 */
export function resolveDictionary(
  text: string,
  services: readonly CatalogService[],
  categories: readonly { id: string; slug: string }[],
  guessCategory: (text: string, allowed: readonly string[]) => string | null,
): DictionaryResult {
  const slugOf = new Map(categories.map((c) => [c.id, c.slug]));
  const matches = matchServices(text, services, 6).filter((m) => slugOf.has(m.service.category_id));
  const first = matches[0];
  if (first?.sure) return { service: first.service, category: slugOf.get(first.service.category_id)!, sure: true };
  const category = guessCategory(text, categories.map((c) => c.slug));
  if (!category) return { service: null, category: null, sure: false };
  // turdagi xizmat — faqat iborasi deyarli to'liq aytilgan bo'lsa ("uyimni tozalash" → «Uy tozalash»; "santexnik kerak" — tur o'zi)
  const inCat = matches.filter((m) => slugOf.get(m.service.category_id) === category && m.strong && m.cover >= 0.99);
  const lead = inCat[0] && (!inCat[1] || inCat[0].score - inCat[1].score >= 0.25) ? inCat[0].service : null;
  return { service: lead, category, sure: false };
}

/** Qidiruvda e'lon bilan solishtiriladigan so'zlar: xizmat nomlari (4 tilda) va sinonimlari */
export function serviceTerms(s: CatalogService): string[] {
  const out = new Set<string>();
  for (const p of [s.name_uz, s.name_ru, s.name_en, s.name_oz, ...s.synonyms]) {
    const v = p.toLowerCase().replace(/\s+/g, " ").trim();
    if (v.length >= 3 && v.length <= 60) out.add(v);
  }
  return [...out].slice(0, 40);
}

/** "plumber.taps" — URL'dagi xizmat kaliti */
export function serviceKey(categorySlug: string, s: Pick<CatalogService, "slug">): string {
  return `${categorySlug}.${s.slug}`;
}

export type WhenKind = "now" | "today" | "tomorrow" | "week";
export interface WhenInfo {
  when: WhenKind | null;
  urgent: boolean;
  /** "arzon" — narx bo'yicha tartib */
  cheap: boolean;
}

const W = (xs: string[]) => xs.map((x) => clean(x));
const NOW = W(["hozir", "hoziroq", "darhol", "сейчас", "срочно", "now", "right now", "asap"]);
const URGENT = W(["tez", "tezda", "tezroq", "shoshilinch", "zudlik", "zudlik bilan", "darhol", "hoziroq", "srochno", "срочно", "urgent", "asap", "emergency", "avariya", "авария"]);
const TODAY = W(["bugun", "bugunoq", "kechqurun", "segodnya", "сегодня", "today", "tonight", "вечером"]);
const TOMORROW = W(["ertaga", "ertangi", "zavtra", "завтра", "tomorrow"]);
const WEEK = W([
  "shu hafta", "hafta ichida", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba", "yakshanba", "на этой неделе",
  "понедельник", "вторник", "среду", "четверг", "пятницу", "субботу", "воскресенье", "this week", "weekend", "dam olish kuni",
]);
const CHEAP = W(["arzon", "arzonroq", "qimmat emas", "дешево", "недорого", "cheap", "budget"]);

function hasAny(norm: string, list: string[]): boolean {
  const padded = ` ${norm} `;
  return list.some((w) => padded.includes(` ${w} `) || (w.length >= 5 && padded.includes(` ${w}`)));
}

/** Vaqt, shoshilinchlik va "arzon" — oddiy so'zlardan (AI'siz) */
export function detectWhen(text: string): WhenInfo {
  const norm = clean(text);
  const when: WhenKind | null = hasAny(norm, NOW)
    ? "now"
    : hasAny(norm, TODAY)
      ? "today"
      : hasAny(norm, TOMORROW)
        ? "tomorrow"
        : hasAny(norm, WEEK)
          ? "week"
          : null;
  return { when, urgent: hasAny(norm, URGENT), cheap: hasAny(norm, CHEAP) };
}

/**
 * Tibbiy yoki litsenziya talab qiladigan xizmat (ega, 2026-12-17: "Darhol, ogohlantirish bilan") — e'londa
 * «Malakasi tekshirilmagan» belgisi: tur litsenziyali yoki e'londagi xizmatlardan biri litsenziyali.
 */
export function needsLicense(category: { licensed: boolean } | null | undefined, listingServices: readonly string[], services: readonly CatalogService[]): boolean {
  if (category?.licensed) return true;
  const said = new Set(listingServices.map((s) => s.toLowerCase().trim()));
  return services.some((s) => s.licensed && [s.name_uz, s.name_ru, s.name_en, s.name_oz].some((n) => said.has(n.toLowerCase())));
}

/** Turlarni bo'limlarga ajratadi (bo'lim tartibida; bo'sh bo'lim tashlanadi; bo'limsiz tur — «Boshqa»da) */
export function groupByCatalog<G extends { id: string; slug: string }, C extends { group_id: string | null }>(
  groups: readonly G[],
  categories: readonly C[],
): { group: G; items: C[] }[] {
  const other = groups.find((g) => g.slug === "other");
  const known = new Set(groups.map((g) => g.id));
  return groups
    .map((g) => ({
      group: g,
      items: categories.filter((c) => c.group_id === g.id || (g === other && (!c.group_id || !known.has(c.group_id)))),
    }))
    .filter((x) => x.items.length);
}
