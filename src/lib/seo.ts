import type { Metadata } from "next";
import type { Locale } from "@/lib/i18n/config";

/** "/jobs?category=x" + lang=ru → "/jobs?category=x&lang=ru" */
export function withLang(path: string, locale: Locale): string {
  if (locale === "uz") return path;
  return `${path}${path.includes("?") ? "&" : "?"}lang=${locale}`;
}

/**
 * Til versiyalari (hreflang): o'zbekcha — asosiy URL, ruscha — ?lang=ru, inglizcha — ?lang=en.
 * Canonical joriy tilga mos: ruscha sahifa o'zbekchaning dublikati deb hisoblanmaydi.
 */
export function localeAlternates(path: string, locale: Locale): NonNullable<Metadata["alternates"]> {
  return {
    canonical: withLang(path, locale),
    languages: { uz: path, "uz-Cyrl": withLang(path, "oz"), ru: withLang(path, "ru"), en: withLang(path, "en"), "x-default": path },
  };
}

/** Standart ijtimoiy tarmoq rasmi (logo + shior, scripts/brand/build-brand.py): sahifa o'z rasmini bermasa — shu */
export const DEFAULT_OG_IMAGE = { url: "/brand/og-default.png", width: 1200, height: 630, alt: "Ish topdim" } as const;

/**
 * Sitemap XML'iga yoziladigan manzil. Next.js `<loc>` va `href` ni escape qilmaydi (2026-12: `?category=it&lang=ru` dagi
 * xom `&` XML'ni buzib, Google butun sitemap'ni "Ошибка разбора, строка 114" bilan rad etgan, 0 sahifa). Shuning uchun:
 * kirillcha slug'lar foiz-kodlanadi (RFC 3986), XML maxsus belgilari — entity.
 */
export function sitemapUrl(raw: string): string {
  return new URL(raw).href.replace(/&/g, "&amp;").replace(/'/g, "&apos;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
