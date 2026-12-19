"use server";

import { z } from "zod";
import { getT } from "@/lib/i18n/server";
import { createPublicClient } from "@/lib/supabase/public";
import { createAdminClient } from "@/lib/supabase/admin";
import { isProhibitedProfession } from "@/features/moderation/policy";
import type { WorkerExtraKey } from "@/features/post/requirements";

export interface ChatProfession {
  id: string;
  name: string;
  /** e'lon berishda faqat tanlanadigan (eng quyi) kasb; qidiruvda guruh ham bo'ladi */
  selectable: boolean;
  /** ishchi e'lonida kasbga xos savollar (haydovchi, kuryer, usta) */
  extraKeys?: WorkerExtraKey[];
  /** kategoriya belgisi (categories.icon, lucide nomi) — ro'yxat qatorida kichik rangli belgi (2026-12-12) */
  icon?: string | null;
}

interface Node {
  id: string;
  name_uz: string;
  name_ru: string;
  name_en: string | null;
  selectable: boolean;
}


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
