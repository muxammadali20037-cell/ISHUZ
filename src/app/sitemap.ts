import type { MetadataRoute } from "next";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { getServerEnv, publicEnv } from "@/lib/env";
import { MASTERS_ENABLED } from "@/features/masters/flags";
import { masterSearchHref } from "@/features/masters/schema";
import { sitemapLanguages, sitemapUrl } from "@/lib/seo";
import { listingSlugsWithJobs, professionPagesWithJobs } from "@/features/jobs/listing-seo";
import { jobsHref } from "@/features/jobs/search-params";
import { LANDINGS } from "@/features/seo-pages/landings";
import { ARTICLES, ARTICLES_PATH, articlePath } from "@/features/seo-pages/articles";

/** Soatiga bir marta yangilanadi */
export const revalidate = 3600;

/** Har bir sahifa uchun kirill, ruscha va inglizcha versiya (?lang=…) — hreflang */
function entry(base: string, path: string, e: Omit<MetadataRoute.Sitemap[number], "url">): MetadataRoute.Sitemap[number] {
  const languages = Object.fromEntries(Object.entries(sitemapLanguages(`${base}${path}`)).map(([k, v]) => [k, sitemapUrl(v)]));
  return { url: sitemapUrl(`${base}${path}`), ...e, alternates: { languages } };
}

/**
 * Ommaviy sahifalar: bosh sahifa, ish ro'yxati (hudud va soha bo'yicha), kompaniyalar katalogi, ish beruvchilar uchun,
 * faol (muddati o'tmagan) vakansiyalar va kompaniyalar. `/search` (bosqichli tanlash, URL variantlari ko'p) — noindex.
 * Nomzodlar profillari kiritilmaydi (maxfiylik). Anonim client (cookie'siz) — RLS faqat ommaviy ma'lumot beradi.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getServerEnv().APP_URL.replace(/\/$/, "");
  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    entry(base, "/", { lastModified: now, changeFrequency: "daily", priority: 1 }),
    entry(base, "/jobs", { lastModified: now, changeFrequency: "hourly", priority: 0.9 }),
    entry(base, "/students", { lastModified: now, changeFrequency: "daily", priority: 0.6 }),
    entry(base, "/help", { lastModified: now, changeFrequency: "monthly", priority: 0.3 }),
    entry(base, "/about", { lastModified: now, changeFrequency: "monthly", priority: 0.4 }),
    entry(base, "/raqamlar", { lastModified: now, changeFrequency: "daily", priority: 0.4 }),
    entry(base, "/companies", { lastModified: now, changeFrequency: "daily", priority: 0.6 }),
    entry(base, "/kasblar", { lastModified: now, changeFrequency: "daily", priority: 0.6 }),
    // ommabop qidiruv sahifalari: "kunlik ish", "tajribasiz ish", "masofaviy ish", "yarim kunlik ish"
    ...LANDINGS.map((l) => entry(base, l.path, { lastModified: now, changeFrequency: "daily", priority: 0.7 })),
    // maslahatlar — matni faqat o'zbekcha, shuning uchun ?lang=ru/en versiyalari ko'rsatilmaydi
    { url: sitemapUrl(`${base}${ARTICLES_PATH}`), lastModified: now, changeFrequency: "weekly", priority: 0.5 },
    ...ARTICLES.map((a) => ({ url: sitemapUrl(`${base}${articlePath(a.slug)}`), lastModified: new Date(a.published), changeFrequency: "monthly" as const, priority: 0.5 })),
    ...(MASTERS_ENABLED ? [entry(base, "/ustalar", { lastModified: now, changeFrequency: "daily", priority: 0.6 })] : []),
    entry(base, "/jobs/xarita", { lastModified: now, changeFrequency: "daily", priority: 0.5 }),
    entry(base, "/for-employers", { lastModified: now, changeFrequency: "monthly", priority: 0.6 }),
    entry(base, "/privacy", { lastModified: now, changeFrequency: "yearly", priority: 0.1 }),
    entry(base, "/cookies", { lastModified: now, changeFrequency: "yearly", priority: 0.1 }),
    entry(base, "/terms", { lastModified: now, changeFrequency: "yearly", priority: 0.1 }),
  ];
  try {
    const supabase = createSupabaseClient<Database>(publicEnv.NEXT_PUBLIC_SUPABASE_URL, publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
    const [vacancies, companies, categories, regions, masterGroups, masterCategories] = await Promise.all([
      // muddati o'tgan (cron hali yopmagan) e'lonlar kiritilmaydi — sahifasi noindex
      supabase
        .from("vacancies")
        .select("slug, updated_at, company_id, category_id, region_id, is_remote, profession_node_id")
        .eq("status", "active")
        .or(`expires_at.is.null,expires_at.gt.${now.toISOString()}`)
        .order("published_at", { ascending: false })
        .limit(20000),
      supabase.from("companies").select("id, slug, updated_at").eq("is_blocked", false).not("slug", "is", null).limit(10000),
      supabase.from("categories").select("id, slug").eq("is_active", true).order("sort_order"),
      supabase.from("regions").select("id, slug").eq("is_active", true).order("sort_order"),
      // xizmatlar: 16 bo'lim va 31 tur ("santexnik", "konditsioner ustasi", "repetitor" kabi qidiruvlar uchun)
      MASTERS_ENABLED ? supabase.from("master_groups").select("slug").eq("is_active", true).order("sort_order") : Promise.resolve({ data: [] }),
      MASTERS_ENABLED ? supabase.from("master_categories").select("slug").eq("is_active", true).order("sort_order") : Promise.resolve({ data: [] }),
    ]);
    // "Toshkentda ish", "haydovchi ishi" kabi qidiruvlar uchun: hudud va soha sahifalari — faqat e'loni borlari
    // (bo'sh sahifa noindex, features/jobs/metadata.ts; sitemap'da noindex sahifa bo'lsa Search Console xato beradi)
    const withListings = listingSlugsWithJobs(vacancies.data ?? [], categories.data ?? [], regions.data ?? []);
    // "Quruvchi ishi" — kasb sahifasi faqat kamida 3 ta e'lon bo'lsa (PROFESSION_PAGE_MIN; kami — canonical soha sahifasiga)
    const nodeIds = [...new Set((vacancies.data ?? []).map((v) => v.profession_node_id).filter((id): id is string => !!id))];
    const nodes = nodeIds.length
      ? ((await supabase.from("profession_nodes").select("id, slug, category_id").eq("is_active", true).in("id", nodeIds)).data ?? [])
      : [];
    const professionPages = professionPagesWithJobs(vacancies.data ?? [], nodes, categories.data ?? []);
    const listing = [
      ...withListings.categories.map((slug) => `/jobs?category=${slug}`),
      ...professionPages.map((p) => jobsHref(p)),
      ...withListings.regions.map((slug) => `/jobs?region=${slug}`),
    ].map((path) => entry(base, path, { lastModified: now, changeFrequency: "daily", priority: 0.7 }));
    const withJobs = new Set((vacancies.data ?? []).map((v) => v.company_id).filter(Boolean));
    // xizmat bo'limlari va turlari (tur sahifasi — /ustalar/qidiruv?k=…, faqat tur tanlanganda indekslanadi)
    const services = [
      ...(masterGroups.data ?? []).map((g) => `/ustalar/bolim/${g.slug}`),
      ...(masterCategories.data ?? []).map((c) => masterSearchHref({ category: c.slug })),
    ].map((path) => entry(base, path, { lastModified: now, changeFrequency: "daily", priority: 0.6 }));
    return [
      ...staticPages,
      ...listing,
      ...services,
      ...(vacancies.data ?? []).map((v) => entry(base, `/jobs/${v.slug}`, { lastModified: new Date(v.updated_at), changeFrequency: "daily", priority: 0.8 })),
      ...(companies.data ?? [])
        // faqat faol vakansiyasi bor kompaniyalar: bo'sh va sinov kompaniyalar (prod 2026-11: "index", "motorix") indeksga
        // tushmaydi — ularning sahifasi ham noindex (company/[slug] metadata)
        .filter((c) => c.slug && withJobs.has(c.id))
        .map((c) => entry(base, `/company/${c.slug}`, { lastModified: new Date(c.updated_at), changeFrequency: "weekly", priority: 0.5 })),
    ];
  } catch (error) {
    console.error("[sitemap]", error instanceof Error ? error.message : error);
    return staticPages;
  }
}
