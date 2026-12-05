/**
 * Til bo'yicha matn tanlash va JSON-LD (FAQPage, Article, BreadcrumbList) — sof funksiyalar, vitest bilan tekshiriladi.
 * Kirillcha o'zbekcha (oz) — o'zbekcha lotin matndan avtomatik.
 */
import type { Metadata } from "next";
import { latinToCyrillic } from "@/lib/i18n/translit";
import type { Locale } from "@/lib/i18n/config";
import { withLang } from "@/lib/seo";
import type { VacancyCardData } from "@/components/shared/vacancy-card";
import type { Landing, LandingText } from "./landings";

function cyr<T>(v: T): T {
  if (typeof v === "string") return latinToCyrillic(v) as T;
  if (Array.isArray(v)) return v.map(cyr) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cyr(x)])) as T;
  return v;
}

export function landingText(l: Landing, locale: Locale): LandingText {
  if (locale === "ru") return l.ru;
  if (locale === "en") return l.en;
  if (locale === "oz") return cyr(l.uz);
  return l.uz;
}

/** o'zbekcha matnni kirillchaga (maqolalar uchun ham) */
export function toLocaleUz<T>(v: T, locale: Locale): T {
  return locale === "oz" ? cyr(v) : v;
}

const esc = (json: unknown) => JSON.stringify(json).replace(/</g, "\\u003c");

export function faqJsonLd(faq: { q: string; a: string }[]): string {
  return esc({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  });
}

export function breadcrumbJsonLd(items: { name: string; url: string }[]): string {
  return esc({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
  });
}

/**
 * Faqat o'zbekcha matnli sahifa (maqolalar): hreflang — uz va uz-Cyrl. Ruscha/inglizcha interfeysda ham matn o'zbekcha,
 * shuning uchun ?lang=ru o'zbekcha sahifaning nusxasi — canonical o'zbekchaga.
 */
export function uzOnlyAlternates(path: string, locale: Locale): NonNullable<Metadata["alternates"]> {
  return { canonical: withLang(path, locale === "oz" ? "oz" : "uz"), languages: { uz: path, "uz-Cyrl": withLang(path, "oz"), "x-default": path } };
}

export function articleJsonLd(a: { title: string; description: string; url: string; published: string; base: string; brand: string; lang?: string }): string {
  const home = `${a.base.replace(/\/$/, "")}/`;
  return esc({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: a.title,
    description: a.description,
    mainEntityOfPage: a.url,
    datePublished: a.published,
    dateModified: a.published,
    inLanguage: a.lang ?? "uz",
    author: { "@type": "Organization", name: a.brand, url: home },
    publisher: { "@type": "Organization", name: a.brand, logo: { "@type": "ImageObject", url: `${home}icons/icon-512.png` } },
  });
}

/**
 * Ommabop qidiruv sahifasida ko'rsatiladigan 6 ta e'lon va aniq son. Kunlik ishda son faqat hamma faol e'lonlar
 * ko'rib chiqilganda aniq — aks holda son yo'q (tugmada "Barcha mos e'lonlar"), taxminiy raqam yozilmaydi.
 */
export function pickLandingItems(
  l: Pick<Landing, "onlyDaily">,
  found: { items: VacancyCardData[]; total: number } | null,
): { items: VacancyCardData[]; total: number | null } {
  if (!found) return { items: [], total: null };
  if (!l.onlyDaily) return { items: found.items.slice(0, 6), total: found.total };
  const daily = found.items.filter((v) => v.salary_type === "daily");
  return { items: daily.slice(0, 6), total: found.total <= found.items.length ? daily.length : null };
}
