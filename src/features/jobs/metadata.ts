import "server-only";

import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { getCategories, getRegions } from "@/lib/reference";
import { localeAlternates } from "@/lib/seo";
import { formatSalaryRange } from "@/lib/format";
import { descriptionExcerpt } from "./description";
import { countActiveFilters, jobsHref, type JobsSearchParams } from "./search-params";
import { listingExamples } from "./listing-seo";
import { searchVacancies } from "./queries";
import type { VacancyDetail } from "./types";
import { BRAND } from "@/config/brand";

/** Soha / hudud / so'rov bo'yicha sarlavha: `<title>` va sahifaning h1'i ("Ish: Toshkent shahri — vakansiyalar") */
export async function jobsListTitle(params: JobsSearchParams): Promise<string> {
  const { t, name } = await getT();
  const [categories, regions] = await Promise.all([getCategories(), getRegions()]);
  const category = params.category ? (categories.find((c) => c.slug === params.category) ?? null) : null;
  const region = params.region ? (regions.find((r) => r.slug === params.region) ?? null) : null;
  if (category && region) return t("jobs.meta.title_category_region", { category: name(category), region: name(region) });
  if (category) return t("jobs.meta.title_category", { category: name(category) });
  if (region) return t("jobs.meta.title_region", { region: name(region) });
  if (params.q) return t("jobs.meta.title_query", { query: params.q });
  return t("jobs.meta.title");
}

/** /jobs sahifasi SEO: sarlavha kategoriya/hududga qarab */
export async function jobsListMetadata(params: JobsSearchParams): Promise<Metadata> {
  const { t, name, locale } = await getT();
  const [categories, regions] = await Promise.all([getCategories(), getRegions()]);
  const category = params.category ? (categories.find((c) => c.slug === params.category) ?? null) : null;
  const region = params.region ? (regions.find((r) => r.slug === params.region) ?? null) : null;
  const title = await jobsListTitle(params);

  let description = t("jobs.meta.description");
  let empty = false;
  // Soha / hudud sahifasi: tavsifda aniq son va e'lonlar ("Toshkent shahri: 15 ta faol vakansiya — Quruvchi, …"),
  // bo'sh bo'lsa — noindex (sitemap'ga ham kirmaydi). Natija sahifa bilan umumiy (searchVacancies so'rov ichida bir marta).
  if ((category || region) && !params.q && params.page === 1) {
    try {
      const result = await searchVacancies(params);
      empty = result.total === 0;
      if (!empty) {
        const examples = listingExamples(result.items.map((v) => v.title));
        const more = result.total > examples.length ? t("jobs.meta.and_more") : "";
        const place = [category ? name(category) : null, region ? name(region) : null].filter(Boolean).join(", ");
        description = t("jobs.meta.description_place", { place, count: result.total, examples: `${examples.join(", ")}${more}` });
      }
    } catch {
      // qidiruv xatosi — umumiy tavsif, indeks holati o'zgarmaydi
    }
  }
  const canonical = jobsHref({ category: params.category, subcategory: params.subcategory, region: params.region });
  const noindex = empty || params.page > 1 || !!params.q || countActiveFilters(params) > 2;
  return {
    title,
    description,
    alternates: localeAlternates(canonical, locale),
    openGraph: { title: `${title} · ${BRAND.name}`, description, url: canonical, type: "website", locale: locale === "ru" ? "ru_RU" : locale === "en" ? "en_US" : locale === "oz" ? "uz_UZ" : "uz_UZ" },
    robots: noindex ? { index: false, follow: true } : undefined,
  };
}

/** /jobs/[slug] SEO: "{title} — {company}", maosh/manzil/tavsif qisqartmasi, OpenGraph */
export async function vacancyMetadata(v: VacancyDetail): Promise<Metadata> {
  const { t, locale, name } = await getT();
  const company = v.company?.name ?? t("common.role.employer");
  const salary =
    v.salary_negotiable || (!v.salary_from && !v.salary_to)
      ? t("common.labels.negotiable")
      : formatSalaryRange(v.salary_from, v.salary_to, locale, {
          negotiable: t("common.labels.negotiable"),
          from: t("common.labels.salary_from"),
          to: t("common.labels.salary_to"),
        });
  const location = v.is_remote ? t("jobs.detail.remote") : [name(v.district), name(v.region)].filter(Boolean).join(", ") || t("common.labels.not_specified");
  // qidiruv natijasida joy ham ko'rinsin: "Kassir — Orient Savdo, Toshkent shahri"
  const city = v.is_remote ? t("jobs.detail.remote") : name(v.region);
  const title = city ? `${v.title} — ${company}, ${city}` : `${v.title} — ${company}`;
  const description = [t("jobs.meta.detail_description", { title: v.title, company, salary, location }), descriptionExcerpt(v.description, 120)]
    .filter(Boolean)
    .join(" ")
    .slice(0, 300);
  const url = `/jobs/${v.slug}`;
  return {
    title,
    description,
    alternates: localeAlternates(url, locale),
    openGraph: {
      title: `${title} · ${BRAND.name}`,
      description,
      url,
      type: "article",
      publishedTime: v.published_at ?? undefined,
      // Telegram/Facebook oldindan ko'rinishi: vakansiya reklama kartasi
      images: [{ url: `/api/promo/vacancy/${v.slug}?f=og`, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
    // muddati o'tgan (cron hali yopmagan) ham indekslanmaydi — Google Jobs eskirgan e'lonni ko'rsatmasin
    robots: v.status === "active" && !v.is_expired ? undefined : { index: false, follow: true },
  };
}
