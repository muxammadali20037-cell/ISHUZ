import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createPublicClient, REFERENCE_CACHE } from "@/lib/supabase/public";
import { getRegions } from "@/lib/reference";
import type { MasterSearchParams } from "./schema";
import { understandMasterQuery } from "./understand";
import { serviceTerms, type CatalogService } from "./catalog";
import { getServiceCatalog, type ServiceResolution } from "./service-search";
import { normalizeMasterSlug } from "./slug";
import { SERVICE_TRADES } from "./trade";
import {
  MASTER_PAGE_SIZE,
  type MasterCategory,
  type MasterDetail,
  type MasterPublic,
  type MasterRequest,
  type MyMasterListing,
  type PublicMasterReview,
} from "./types";

/** Xizmat kategoriyalari (12 ta) — ma'lumotnoma kabi keshlanadi (1 soat, admin o'zgartirsa "reference" tegi) */
const loadCategories = unstable_cache(
  async (): Promise<MasterCategory[]> => {
    const { data, error } = await createPublicClient()
      .from("master_categories")
      .select("*")
      .eq("is_active", true)
      .order("sort_order");
    if (error) throw new Error(error.message);
    return data ?? [];
  },
  ["ref:master_categories"],
  REFERENCE_CACHE,
);
export const getMasterCategories = cache(
  async (): Promise<MasterCategory[]> => {
    try {
      return await loadCategories();
    } catch (e) {
      console.error("[masters] categories", e instanceof Error ? e.message : e);
      return [];
    }
  },
);

/** «Ish qidiryapman»da usta kasbi tanlansa — xizmat e'loniga (trade.ts): kasb tuguni id → xizmat bo'limi slug */
const loadServiceTrades = unstable_cache(
  async (): Promise<Record<string, string>> => {
    const { data, error } = await createPublicClient()
      .from("profession_nodes")
      .select("id, slug")
      .in("slug", Object.keys(SERVICE_TRADES));
    if (error) throw new Error(error.message);
    return Object.fromEntries((data ?? []).map((n) => [n.id, SERVICE_TRADES[n.slug]!]));
  },
  ["ref:service_trades"],
  REFERENCE_CACHE,
);
export const getServiceTrades = cache(async (): Promise<Record<string, string>> => {
  try {
    return await loadServiceTrades();
  } catch (e) {
    console.error("[masters] service trades", e instanceof Error ? e.message : e);
    return {};
  }
});

export const MASTERS_TAG = "masters";
/** Kategoriya bo'yicha faol e'lonlar soni (demo bilan va demosiz) — 60 s kesh; moderatsiya/joylash updateTag bilan yangilaydi */
const loadCounts = unstable_cache(
  async () => loadCountsFresh(),
  ["masters-category-counts-v1"],
  { revalidate: 60, tags: [MASTERS_TAG] },
);
// bozor paneli bilan bir xil qoida: MARKET_CACHE_SECONDS=0 (E2E stend) — keshsiz
const COUNTS_CACHED = Number(process.env.MARKET_CACHE_SECONDS ?? 600) > 0;
async function loadCountsFresh(): Promise<
  Record<string, { active: number; real: number }>
> {
  const { data, error } = await createPublicClient().rpc(
    "master_category_counts",
  );
  if (error) throw new Error(error.message);
  return Object.fromEntries(
    (data ?? []).map((r) => [
      r.category_id,
      { active: Number(r.active_count), real: Number(r.real_count) },
    ]),
  );
}
export async function getMasterCategoryCounts(): Promise<Record<
  string,
  { active: number; real: number }
> | null> {
  try {
    return COUNTS_CACHED ? await loadCounts() : await loadCountsFresh();
  } catch (e) {
    console.error("[masters] counts", e instanceof Error ? e.message : e);
    return null;
  }
}

/** Ko'p qidirilgan xizmatlar (0111: oxirgi 30 kun, kamida 3 marta) — 10 daqiqa kesh; bo'lmasa — bo'sh (bo'lim yashiriladi) */
const loadPopular = unstable_cache(
  async (): Promise<string[]> => {
    const { data, error } = await createPublicClient().rpc("master_popular_services", { p_days: 30, p_limit: 8 });
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => r.service_id);
  },
  ["masters-popular-services-v1"],
  { revalidate: 600, tags: [MASTERS_TAG] },
);
export async function getPopularServiceIds(): Promise<string[]> {
  try {
    return COUNTS_CACHED ? await loadPopular() : (await createPublicClient().rpc("master_popular_services", { p_days: 30, p_limit: 8 })).data?.map((r) => r.service_id) ?? [];
  } catch (e) {
    console.error("[masters] popular", e instanceof Error ? e.message : e);
    return [];
  }
}

export interface MasterSearchResult {
  items: MasterPublic[];
  total: number;
  /** so'rovdan tanib olingan kategoriya ("santexnik kerak" → plumber), kategoriya alohida tanlanmagan bo'lsa */
  understood?: string | null;
  /** qidirilgan aniq xizmat (URL'da tanlangan yoki so'rovdan tanilgan) */
  service?: CatalogService | null;
  /** qo'llangan tuman (so'rovdan tanilgan bo'lsa ham) */
  districtId?: string | null;
  regionSlug?: string | null;
}

/**
 * Ommaviy qidiruv (telefonsiz, reyting bilan — 0111 master_search). Xato — null (sahifa halol "vaqtincha ochilmadi" deydi).
 * URL'da tanlangan tur/xizmat/hudud — ustun; aks holda so'rovdan tanilgani (resolution: lug'at yoki AI). Aniq xizmat bo'lsa —
 * uning nomlari va sinonimlari bo'yicha mos e'lonlar yuqorida. Hech narsa tanilmasa — so'zlar bo'yicha (butun gap, keyin har so'z).
 */
export async function searchMasters(
  p: Partial<MasterSearchParams> & { limit?: number },
  opts: { resolution?: ServiceResolution | null } = {},
): Promise<MasterSearchResult | null> {
  const [categories, regions, catalog] = await Promise.all([
    getMasterCategories(),
    getRegions(),
    getServiceCatalog(),
  ]);
  const empty: MasterSearchResult = { items: [], total: 0 };
  const r = opts.resolution ?? null;
  let category = p.category ? (categories.find((c) => c.slug === p.category) ?? null) : null;
  if (p.category && !category) return empty;
  let service: CatalogService | null = null;
  if (p.service) {
    const [cs, ss] = p.service.split(".");
    const c = categories.find((x) => x.slug === cs) ?? null;
    service = c ? (catalog.services.find((s) => s.category_id === c.id && s.slug === ss) ?? null) : null;
    if (!c || !service || (category && category.id !== c.id)) return empty;
    category = c;
  }
  // URL'da tanlanmagan — so'rovdan tanilgani
  const understood = !category && r?.category ? (categories.find((c) => c.slug === r.category) ?? null) : null;
  if (understood) {
    category = understood;
    service = r?.service && r.service.category_id === understood.id ? r.service : null;
  }
  const regionSlug = p.region || r?.regionSlug || "";
  const region = regionSlug ? (regions.find((x) => x.slug === regionSlug) ?? null) : null;
  if (p.region && !region) return empty;
  // tuman: URL'dagisi (hudud bilan), yoki hudud ham so'rovdan tanilgan bo'lsa — so'rovdagisi
  const districtId = p.region ? p.district || null : region ? (r?.districtId ?? null) : null;
  const sort = p.sort && p.sort !== "best" ? p.sort : r?.cheap ? "price" : "best";
  const limit = p.limit ?? MASTER_PAGE_SIZE;
  const text = p.q?.trim() ?? "";
  const rest = text && category && !service ? understandMasterQuery(text, [category.slug]).rest : [];
  const terms = service ? serviceTerms(service) : rest.length ? rest : null;
  const run = async (query: string | null): Promise<MasterSearchResult | null> => {
    const { data, error } = await createPublicClient().rpc("master_search", {
      p_category: category?.id ?? undefined,
      p_terms: terms ?? undefined,
      p_region: region?.id ?? undefined,
      p_district: districtId ?? undefined,
      p_query: query || undefined,
      p_min_experience: p.exp || undefined,
      p_price_max: p.price || undefined,
      p_min_rating: p.rating || undefined,
      p_sort: sort,
      p_limit: limit,
      p_offset: ((p.page ?? 1) - 1) * limit,
    });
    if (error) {
      console.error("[masters] search", error.code, error.message);
      return null;
    }
    const items = data ?? [];
    return {
      items,
      total: Number(items[0]?.total_count ?? 0),
      understood: understood?.slug ?? null,
      service,
      districtId,
      regionSlug: region?.slug ?? null,
    };
  };
  // tur/xizmat bor (tanlangan yoki tanilgan) — yozilgan gap filtr emas, faqat tartib uchun
  if (category || !text) return run(null);
  // hech narsa tanilmadi: avval butun gap, keyin har so'z (uzunidan boshlab) — birinchi natija bergani
  const first = await run(text);
  if (!first || first.total > 0) return first;
  const words = understandMasterQuery(text).rest;
  for (const w of [...words].sort((a, b) => b.length - a.length).slice(0, 3)) {
    const res = await run(w);
    if (!res || res.total > 0) return res;
  }
  return first;
}

export const getMasterSlugRedirect = cache(async (rawSlug: string): Promise<string | null> => {
  const slug = normalizeMasterSlug(rawSlug);
  if (!slug) return null;
  const { data, error } = await createPublicClient().rpc("master_slug_redirect", { p_slug: slug });
  if (error) {
    console.error("[masters] master_slug_redirect", error.code, error.message);
    return null;
  }
  return data && data !== slug ? data : null;
});

export const getMasterBySlug = cache(
  async (rawSlug: string): Promise<MasterDetail | null> => {
    const slug = normalizeMasterSlug(rawSlug);
    if (!slug) return null;
    const { data, error } = await createPublicClient().rpc(
      "master_listing_public",
      { p_slug: slug },
    );
    if (error) {
      console.error("[masters] detail", error.code, error.message);
      return null;
    }
    return data?.[0] ?? null;
  },
);

/**
 * Faol e'lon sharhlari (0097: master_reviews_public) — mehmon ham, kirgan ham bir xil ko'radi.
 * Muallif "Ism F." ko'rinishida; telefon va profil id qaytmaydi.
 */
export async function getMasterReviews(
  listingId: string,
  limit = 20,
): Promise<PublicMasterReview[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("master_reviews_public", {
    p_listing_id: listingId,
    p_limit: limit,
  });
  if (error) {
    console.error("[masters] reviews", error.message);
    return [];
  }
  return data ?? [];
}

/** Egasining e'lonlari (barcha holatlar). Aniq filtr: admin RLS bo'yicha hammasini ko'radi — kabinetda faqat o'ziniki */
export async function getMyMasterListings(
  userId: string,
): Promise<MyMasterListing[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("master_listings")
    .select("*")
    .eq("owner_profile_id", userId)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });
  if (error) {
    console.error("[masters] mine", error.message);
    return [];
  }
  return data ?? [];
}

export async function getMyMasterListing(
  id: string,
): Promise<MyMasterListing | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("master_listings")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  return data ?? null;
}

/** Egasining e'lonlariga kelgan so'rovlar (yangisi birinchi); o'zi mijoz sifatida yuborganlari bu yerga kirmaydi */
export async function getMyMasterRequests(
  userId: string,
  limit = 50,
): Promise<
  Array<MasterRequest & { listing: { id: string; title: string } | null }>
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("master_requests")
    .select("*, listing:master_listings!inner(id, title, owner_profile_id)")
    .eq("listing.owner_profile_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("[masters] requests", error.message);
    return [];
  }
  return (data ?? []) as Array<
    MasterRequest & { listing: { id: string; title: string } | null }
  >;
}

/** Admin: moderatsiya navbati va umumiy holat */
export async function getMasterModerationQueue(
  all = false,
): Promise<
  Array<
    MyMasterListing & {
      owner: { first_name: string | null; last_name: string | null } | null;
    }
  >
> {
  const supabase = await createClient();
  let q = supabase
    .from("master_listings")
    .select(
      "*, owner:profiles!master_listings_owner_profile_id_fkey(first_name, last_name)",
    )
    .eq("is_demo", false)
    .order("created_at", { ascending: true })
    .limit(100);
  if (!all) q = q.eq("status", "pending_review");
  const { data, error } = await q;
  if (error) {
    console.error("[masters] queue", error.message);
    return [];
  }
  return (data ?? []) as Array<
    MyMasterListing & {
      owner: { first_name: string | null; last_name: string | null } | null;
    }
  >;
}

export async function getMasterAdminStats(): Promise<{
  active: number;
  pending: number;
  demo: number;
}> {
  const supabase = await createClient();
  const [active, pending, demo] = await Promise.all([
    supabase
      .from("master_listings")
      .select("id", { count: "exact", head: true })
      .eq("status", "active")
      .eq("is_demo", false),
    supabase
      .from("master_listings")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending_review"),
    supabase
      .from("master_listings")
      .select("id", { count: "exact", head: true })
      .eq("is_demo", true),
  ]);
  return {
    active: active.count ?? 0,
    pending: pending.count ?? 0,
    demo: demo.count ?? 0,
  };
}
