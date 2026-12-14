import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createPublicClient, REFERENCE_CACHE } from "@/lib/supabase/public";
import { getRegions } from "@/lib/reference";
import type { MasterSearchParams } from "./schema";
import { understandMasterQuery } from "./understand";
import { normalizeMasterSlug } from "./slug";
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

export interface MasterSearchResult {
  items: MasterPublic[];
  total: number;
  /** so'rovdan tanib olingan kategoriya ("santexnik kerak" → plumber), kategoriya alohida tanlanmagan bo'lsa */
  understood?: string | null;
}

/**
 * Ommaviy qidiruv (telefonsiz). Xato — null (sahifa halol "vaqtincha ochilmadi" deydi).
 * Yozilgan so'z (ega, 2026-11-23: "ustalar bo'limida qidirsam bo'lmadi"): avval kategoriya tanib olinadi ("konditsioner ustasi
 * kerak", "сантехник", "santexnk") — natija o'sha kategoriyadan; qolgan ma'noli so'zlar sarlavha/tavsifda qidiriladi, ular bilan
 * hech narsa chiqmasa — kategoriyaning o'zi. Kategoriya tanilmasa — so'zlar bo'yicha (butun gap, keyin har so'z alohida).
 */
export async function searchMasters(
  p: Partial<MasterSearchParams> & { limit?: number },
): Promise<MasterSearchResult | null> {
  const [categories, regions] = await Promise.all([
    getMasterCategories(),
    getRegions(),
  ]);
  const region = p.region
    ? (regions.find((r) => r.slug === p.region) ?? null)
    : null;
  if ((p.category && !categories.some((c) => c.slug === p.category)) || (p.region && !region))
    return { items: [], total: 0 };
  const text = p.q?.trim() ?? "";
  const understood = text && !p.category ? understandMasterQuery(text, categories.map((c) => c.slug)) : null;
  const slug = p.category || understood?.category || null;
  const category = slug ? (categories.find((c) => c.slug === slug) ?? null) : null;
  const limit = p.limit ?? MASTER_PAGE_SIZE;
  const run = async (query: string | null): Promise<MasterSearchResult | null> => {
    const { data, error } = await createPublicClient().rpc(
      "master_listings_public",
      {
        p_category: category?.id ?? undefined,
        p_region: region?.id ?? undefined,
        p_query: query || undefined,
        p_min_experience: p.exp || undefined,
        p_sort: p.sort ?? "new",
        p_limit: limit,
        p_offset: ((p.page ?? 1) - 1) * limit,
      },
    );
    if (error) {
      console.error("[masters] search", error.code, error.message);
      return null;
    }
    const items = data ?? [];
    return { items, total: Number(items[0]?.total_count ?? 0), understood: understood?.category ?? null };
  };
  // kategoriya alohida tanlangan — avvalgidek (yozilgani — sarlavha/tavsifda)
  if (!understood) return run(text || null);
  const words = understood.rest;
  if (understood.category) {
    if (!words.length) return run(null);
    const narrow = await run(words.join(" "));
    return narrow && narrow.total === 0 ? run(null) : narrow;
  }
  // kategoriya tanilmadi: avval butun gap, keyin har so'z (uzunidan boshlab) — birinchi natija bergani
  const first = await run(text);
  if (!first || first.total > 0) return first;
  for (const w of [...words].sort((a, b) => b.length - a.length).slice(0, 4)) {
    const r = await run(w);
    if (!r || r.total > 0) return r;
  }
  return first;
}

/** Bitta e'lon (faqat faol); topilmasa null */
/** Eski usta e'loni manzili → hozirgi (0101: kirill → lotin, sarlavha tahrirlanganda ham); faol bo'lmasa — null */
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
