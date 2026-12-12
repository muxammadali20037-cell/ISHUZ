/**
 * Trafik manbasi (kanal): odam saytga qayerdan keldi — Telegram, Instagram, Google, to'g'ridan-to'g'ri…
 *
 * Shaxsiy ma'lumot yo'q: faqat kanal nomi (`src`), turi (`med`) va kampaniya (`cmp`). Brauzerda ham, serverda ham ishlaydi.
 *
 * Ustuvorlik: `utm_source` → `?source=pwa` → `?app=android` → Telegram Mini App (`#tgWebAppData`) → `document.referrer` →
 * "direct". Telegram ichidagi brauzer ko'pincha referrer bermaydi — shuning uchun kanal/guruh postlaridagi havolalarga
 * `?utm_source=telegram&utm_campaign=…` qo'shiladi (docs/MARKETING_LINKS.md).
 *
 * Model — "oxirgi to'g'ridan-to'g'ri bo'lmagan manba" (Google Analytics'dagi kabi): `ib_src` cookie'si har yangi tashqi
 * manbada yangilanadi, to'g'ridan-to'g'ri kirish uni o'chirmaydi; 90 kun. Server konversiyalarni (e'lon joylandi, ariza,
 * ish beruvchi ro'yxatdan o'tdi) shu cookie bo'yicha belgilaydi.
 */
export const SOURCE_COOKIE = "ib_src";
export const SOURCE_COOKIE_MAX_AGE = 60 * 60 * 24 * 90;

export interface Touch {
  /** kanal: telegram, instagram, google, direct, … */
  src: string;
  /** turi: social, organic, referral, app, cpc, … */
  med?: string;
  /** kampaniya: utm_campaign yoki Mini App startapp parametri */
  cmp?: string;
}

/** Qiymatni xavfsiz qisqa kalitga aylantiradi: kichik lotin harf, raqam, `_ . -` (analytics `cleanProps` ga mos) */
export function cleanKey(v: string | null | undefined, max = 32): string | undefined {
  if (!v) return undefined;
  const s = v
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_.-]+/g, "_")
    .replace(/^[_.-]+|[_.-]+$/g, "")
    .slice(0, max);
  return s || undefined;
}

const SEARCH_ENGINES: [RegExp, string][] = [
  [/(^|\.)google\.[a-z.]+$/, "google"],
  [/(^|\.)(yandex\.[a-z.]+|ya\.ru)$/, "yandex"],
  [/(^|\.)bing\.com$/, "bing"],
  [/(^|\.)duckduckgo\.com$/, "duckduckgo"],
  [/(^|\.)search\.yahoo\.com$/, "yahoo"],
  [/(^|\.)mail\.ru$/, "mail_ru"],
];

const SOCIAL: [RegExp, string][] = [
  [/(^|\.)(t\.me|telegram\.me|telegram\.org)$/, "telegram"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "facebook"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "linkedin"],
  [/(^|\.)vk\.com$/, "vk"],
  [/(^|\.)ok\.ru$/, "ok"],
  [/(^|\.)(x\.com|twitter\.com|t\.co)$/, "x"],
  [/(^|\.)threads\.net$/, "threads"],
];

/** Referrer manzilidan manba. Saytning o'zi (ichki o'tish) yoki noto'g'ri manzil → null */
export function sourceFromReferrer(referrer: string | null | undefined, ownHost: string): Touch | null {
  if (!referrer) return null;
  let url: URL;
  try {
    url = new URL(referrer);
  } catch {
    return null;
  }
  // Google Play ilovasi (TWA) ochganda: android-app://uz.ishtopdim.app
  if (url.protocol === "android-app:") return { src: "android_app", med: "app" };
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const own = ownHost.toLowerCase().replace(/^www\./, "");
  if (!host || host === own || host.endsWith(`.${own}`)) return null;
  for (const [re, src] of SEARCH_ENGINES) if (re.test(host)) return { src, med: "organic" };
  for (const [re, src] of SOCIAL) if (re.test(host)) return { src, med: "social" };
  const src = cleanKey(host, 40);
  return src ? { src, med: "referral" } : null;
}

export interface TouchInput {
  /** location.search, masalan "?utm_source=telegram" */
  search: string;
  /** document.referrer */
  referrer: string;
  /** location.hostname */
  host: string;
  /** location.hash (Telegram Mini App ma'lumoti shu yerda) */
  hash?: string;
}

/** Joriy kirishning manbasi. Hech narsa bo'lmasa — { src: "direct" } */
export function deriveTouch({ search, referrer, host, hash = "" }: TouchInput): Touch {
  const q = new URLSearchParams(search);
  const utm = cleanKey(q.get("utm_source"));
  if (utm) return compact({ src: utm, med: cleanKey(q.get("utm_medium")), cmp: cleanKey(q.get("utm_campaign"), 40) });
  if (q.get("source") === "pwa") return { src: "pwa", med: "app" };
  if (q.get("app") === "android") return { src: "android_app", med: "app" };
  if (hash.includes("tgWebAppData")) {
    const h = new URLSearchParams(hash.replace(/^#/, ""));
    return compact({ src: "telegram", med: "mini_app", cmp: cleanKey(h.get("tgWebAppStartParam"), 40) });
  }
  return sourceFromReferrer(referrer, host) ?? { src: "direct" };
}

function compact(t: Touch): Touch {
  const out: Touch = { src: t.src };
  if (t.med) out.med = t.med;
  if (t.cmp) out.cmp = t.cmp;
  return out;
}

/** Cookie qiymati: "src|med|cmp" (bo'sh qismlar — bo'sh satr) */
export function encodeTouch(t: Touch): string {
  return [t.src, t.med ?? "", t.cmp ?? ""].join("|");
}

/** Cookie qiymatini tekshirib o'qiydi; buzilgan yoki begona qiymat → null */
export function decodeTouch(raw: string | null | undefined): Touch | null {
  if (!raw) return null;
  let value = raw;
  try {
    value = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const [src, med, cmp] = value.split("|");
  const s = cleanKey(src);
  if (!s || s !== src) return null;
  const m = med ? cleanKey(med) : undefined;
  const c = cmp ? cleanKey(cmp, 40) : undefined;
  if ((med && m !== med) || (cmp && c !== cmp)) return null;
  return compact({ src: s, med: m, cmp: c });
}

/** Statistika hodisasi uchun props: { src, med?, cmp? } */
export function touchProps(t: Touch): Record<string, string> {
  const p: Record<string, string> = { src: t.src };
  if (t.med) p.med = t.med;
  if (t.cmp) p.cmp = t.cmp;
  return p;
}

/** Sessiyada bir xil manbani qayta yubormaslik uchun kalit */
export function touchKey(t: Touch): string {
  return encodeTouch(t);
}
