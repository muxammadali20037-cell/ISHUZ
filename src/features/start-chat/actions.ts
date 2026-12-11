"use server";

import { unstable_cache } from "next/cache";
import { z } from "zod";
import { getT } from "@/lib/i18n/server";
import { createPublicClient } from "@/lib/supabase/public";
import { createAdminClient } from "@/lib/supabase/admin";
import { searchProfessions } from "@/features/professions/queries";
import { isProhibitedProfession } from "@/features/moderation/policy";
import { withWorkerExtraKeys } from "@/features/find/worker-extras";
import type { WorkerExtraKey } from "@/features/post/requirements";
import { byCommonness } from "./common-professions";
import { getProfessionImages } from "@/lib/profession-images/server";

export interface ChatProfession {
  id: string;
  name: string;
  /** e'lon berishda faqat tanlanadigan (eng quyi) kasb; qidiruvda guruh ham bo'ladi */
  selectable: boolean;
  /** ishchi e'lonida kasbga xos savollar (haydovchi, kuryer, usta) */
  extraKeys?: WorkerExtraKey[];
}

interface Node {
  id: string;
  name_uz: string;
  name_ru: string;
  name_en: string | null;
  selectable: boolean;
}

const POPULAR_MAX = 30;

/**
 * Ommabop kasblar: ish qidirishda — faol vakansiyalari ko'p kasblar, ishchi qidirishda — e'loni ko'p kasblar; qolgani
 * daraxtdagi "ommabop" belgili kasblardan (ma'lumot hali kam bo'lsa ham ro'yxat bo'sh qolmaydi). Faqat ochiq (RLS bo'yicha hammaga ko'rinadigan) e'lonlar sanaladi; 10 daqiqa keshda.
 */
const popular = unstable_cache(
  async (mode: "jobs" | "workers"): Promise<Node[]> => {
    const db = createPublicClient();
    const rows =
      mode === "jobs"
        ? (await db.from("vacancies").select("profession_node_id").eq("status", "active").not("profession_node_id", "is", null).limit(2000)).data
        : (await db.from("worker_profiles").select("profession_node_id").eq("is_public", true).not("profession_node_id", "is", null).limit(2000)).data;
    const count = new Map<string, number>();
    for (const r of rows ?? []) if (r.profession_node_id) count.set(r.profession_node_id, (count.get(r.profession_node_id) ?? 0) + 1);
    const topIds = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, POPULAR_MAX).map(([id]) => id);
    const [byId, common] = await Promise.all([
      topIds.length ? db.from("profession_nodes").select("id, name_uz, name_ru, name_en, selectable").in("id", topIds) : Promise.resolve({ data: [] as Node[] }),
      db.from("profession_nodes").select("id, name_uz, name_ru, name_en, selectable").eq("is_popular", true).eq("selectable", true).eq("is_active", true).limit(500),
    ]);
    // daraxt tartibi (sort_order) — ota guruh ichidagi tartib, ommaboplik emas: eng ko'p uchraydigan ishlar birinchi
    common.data?.sort(byCommonness);
    const nodes = new Map<string, Node>();
    for (const id of topIds) {
      const n = (byId.data ?? []).find((x) => x.id === id);
      if (n) nodes.set(n.id, n);
    }
    for (const n of common.data ?? []) {
      if (nodes.size >= POPULAR_MAX) break;
      if (![...nodes.values()].some((y) => y.name_uz === n.name_uz)) nodes.set(n.id, n);
    }
    return [...nodes.values()].filter((n) => !isProhibitedProfession(n));
  },
  ["chat:popular-professions"],
  { revalidate: 600, tags: ["professions"] },
);

export interface ChatProfessionCount extends ChatProfession {
  /** shu kasbdagi ochiq e'lonlar soni (butun O'zbekiston bo'yicha) */
  count: number;
}

/**
 * Hozir e'lonlari BOR kasblar (soni bilan) — qidiruv bo'sh chiqqanda "boshqa qidiruv" takliflari (ega, 2026-11-22: haqiqiy
 * ma'lumot, o'ylab topilgan e'lon yo'q). Ish qidirishda — faol vakansiyalar, ishchi qidirishda — ochiq ishchi e'lonlari.
 * Faqat RLS bo'yicha hammaga ko'rinadigan qatorlar sanaladi. Keshsiz: faqat "topilmadi" holatida chaqiriladi, soni esa
 * hozirgi bo'lishi kerak (keshdagi eski son bosilganda "topilmadi" chiqarishi mumkin edi).
 */
/**
 * Ishchi e'lonlari mehmonga RLS bo'yicha to'g'ridan-to'g'ri ko'rinmaydi (faqat simple_search_workers RPC orqali) — shuning
 * uchun sanash server kaliti bilan, o'sha RPC'dagi shartlar bilan: ochiq, to'ldirilgan, "ish topdim" emas, egasi bloklanmagan.
 * Tashqariga faqat kasb va son chiqadi (shaxsiy ma'lumot yo'q). 2026-12-11: avval ochiq mijoz bilan 0 qaytarardi.
 */
const visibleWorkers = () =>
  createAdminClient()
    .from("worker_profiles")
    .select("profession_node_id, profiles!worker_profiles_profile_id_fkey!inner(is_blocked)")
    .eq("is_public", true)
    .not("onboarding_completed_at", "is", null)
    .neq("status", "not_looking")
    .eq("profiles.is_blocked", false);

const withListings = async (mode: "jobs" | "workers"): Promise<Array<Node & { count: number }>> => {
  const db = createPublicClient();
  const nowIso = new Date().toISOString();
  const res =
    mode === "jobs"
      ? await db.from("vacancies").select("profession_node_id").eq("status", "active").or(`expires_at.is.null,expires_at.gt.${nowIso}`).not("profession_node_id", "is", null).limit(5000)
      : await visibleWorkers().not("profession_node_id", "is", null).limit(5000);
  if (res.error) console.error("[chat] listings by profession", mode, res.error.message);
  const rows = res.data;
  const count = new Map<string, number>();
  for (const r of rows ?? []) if (r.profession_node_id) count.set(r.profession_node_id, (count.get(r.profession_node_id) ?? 0) + 1);
  const top = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  if (!top.length) return [];
  const { data } = await db.from("profession_nodes").select("id, name_uz, name_ru, name_en, selectable").in("id", top.map(([id]) => id));
  return top
    .map(([id, n]) => {
      const node = (data ?? []).find((x) => x.id === id);
      return node ? { ...node, count: n } : null;
    })
    .filter((x): x is Node & { count: number } => !!x && !isProhibitedProfession(x));
};

export async function chatProfessionsWithListings(input: unknown): Promise<ChatProfessionCount[]> {
  const parsed = z.object({ mode: z.enum(["jobs", "workers"]), exclude: z.uuid().nullable().optional() }).safeParse(input);
  if (!parsed.success) return [];
  const { name } = await getT();
  try {
    return (await withListings(parsed.data.mode))
      .filter((n) => n.id !== parsed.data.exclude)
      .slice(0, 6)
      .map((n) => ({ id: n.id, name: name(n), selectable: n.selectable, count: n.count }));
  } catch (e) {
    console.error("[chat] professions with listings", e instanceof Error ? e.message : e);
    return [];
  }
}

export interface ChatProfessionTile extends ChatProfessionCount {
  /** kasb rasmi (tayyor bo'lsa) */
  image: string | null;
}

/**
 * ishchi qidirishdagi rasmli kartalar uchun xom ma'lumot (tilsiz). Keshsiz — `withListings` kabi: soni hozirgi bo'lsin
 * (eski keshdagi kasb bosilsa "topilmadi" chiqmasin); faqat ishchi qidirish boshlanganda chaqiriladi.
 */
const workerTilesRaw = async () => {
  const [top, { count }] = await Promise.all([
    withListings("workers"),
    createAdminClient()
      .from("worker_profiles")
      .select("id, profiles!worker_profiles_profile_id_fkey!inner(is_blocked)", { count: "exact", head: true })
      .eq("is_public", true)
      .not("onboarding_completed_at", "is", null)
      .neq("status", "not_looking")
      .eq("profiles.is_blocked", false),
  ]);
  const items = top.slice(0, 8);
  const images = await getProfessionImages(items.map((n) => n.id));
  return { total: count ?? 0, items: items.map((n) => ({ ...n, image: images[n.id] ?? null })) };
};

/**
 * "Qanday ishchi kerak?" — rasmli kartalar (ega, 2026-12-11: eski oyna "umuman yoqmayapti"; reklamadan kelgan ish beruvchi
 * darhol ishchilar borligini ko'rsin): hozir ochiq e'loni BOR kasblar (ko'pi bilan 8 ta, soni bilan — bosilsa bo'sh
 * natija chiqmaydi) va jami ochiq ishchi e'lonlari soni. Faqat RLS bo'yicha hammaga ko'rinadigan qatorlar sanaladi.
 */
export async function chatWorkerTiles(): Promise<{ total: number; items: ChatProfessionTile[] }> {
  const { name } = await getT();
  try {
    const raw = await workerTilesRaw();
    const named = await withWorkerExtraKeys(raw.items.map((n) => ({ id: n.id, name: name(n), selectable: n.selectable })));
    return { total: raw.total, items: named.map((p, i) => ({ ...p, count: raw.items[i]!.count, image: raw.items[i]!.image })) };
  } catch (e) {
    console.error("[chat] worker tiles", e instanceof Error ? e.message : e);
    return { total: 0, items: [] };
  }
}

/**
 * Chatdagi kasb tanlash (ega, 2026-11-22: "boshida 3 tasi ko'rinsin, «Hammasi» bosilsa hammasi, yoki qidiruvga yozsin"):
 * `q` bo'lmasa — ommabop kasblar, bo'lsa — kasblar daraxtidan qidiruv.
 */
export async function chatProfessions(input: unknown): Promise<ChatProfession[]> {
  const parsed = z.object({ mode: z.enum(["jobs", "workers"]), q: z.string().max(80).optional() }).safeParse(input);
  if (!parsed.success) return [];
  const { name } = await getT();
  const q = parsed.data.q?.trim() ?? "";
  try {
    if (q.length >= 2) {
      const hits = await searchProfessions(q, null, 12);
      return withWorkerExtraKeys(hits.map((h) => ({ id: h.id, name: name(h), selectable: h.selectable })));
    }
    return withWorkerExtraKeys((await popular(parsed.data.mode)).map((n) => ({ id: n.id, name: name(n), selectable: n.selectable })));
  } catch (e) {
    console.error("[chat] professions", e instanceof Error ? e.message : e);
    return [];
  }
}
