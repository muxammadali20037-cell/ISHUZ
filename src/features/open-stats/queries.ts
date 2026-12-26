import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { MASTERS_ENABLED } from "@/features/masters/flags";
import { weekStarts, type OpenStats } from "./model";

/**
 * /raqamlar — ochiq raqamlar (ega, 2026-12-26: «odamlar ishonishi uchun»). Hammasi bazadan to'g'ridan-to'g'ri sanaladi
 * (service role, faqat sonlar — hech qanday shaxsiy ma'lumot chiqmaydi), soatiga bir yangilanadi. Bitta son o'qilmasa —
 * o'sha son ko'rsatilmaydi (taxminiy yoki eski raqam yozilmaydi).
 */
async function load(): Promise<OpenStats> {
  const db = createAdminClient();
  const now = new Date();
  const nowIso = now.toISOString();
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const count = async (q: PromiseLike<{ count: number | null; error: { message: string } | null }>): Promise<number | null> => {
    const { count: n, error } = await q;
    if (error) {
      console.warn("[open-stats]", error.message);
      return null;
    }
    return n ?? 0;
  };
  const head = { count: "exact" as const, head: true };
  const weeks = weekStarts(now, 8);

  const [users, usersWeek, workers, vacancies, gov, masters, companies, applications, hired, reports, rejectedVac, rejectedWorkers, ...perWeek] = await Promise.all([
    count(db.from("profiles").select("id", head)),
    count(db.from("profiles").select("id", head).gte("created_at", weekAgo)),
    count(db.from("worker_profiles").select("id", head).is("deleted_at", null).is("paused_at", null).eq("is_public", true).in("status", ["active", "open"])),
    count(db.from("vacancies").select("id", head).eq("status", "active").or(`expires_at.is.null,expires_at.gt.${nowIso}`)),
    count(db.from("gov_vacancies").select("id", head).eq("active", true)),
    MASTERS_ENABLED ? count(db.from("master_listings").select("id", head).eq("status", "active")) : Promise.resolve(null),
    count(db.from("companies").select("id", head).eq("verification_status", "verified")),
    count(db.from("applications").select("id", head)),
    count(db.from("applications").select("id", head).eq("status", "hired")),
    count(db.from("reports").select("id", head)),
    count(db.from("vacancies").select("id", head).eq("moderation_state", "rejected")),
    count(db.from("worker_profiles").select("id", head).eq("moderation_state", "rejected")),
    ...weeks.map((w) => count(db.from("profiles").select("id", head).gte("created_at", w.from).lt("created_at", w.to))),
  ]);
  const rejected = rejectedVac === null || rejectedWorkers === null ? null : rejectedVac + rejectedWorkers;
  return {
    at: nowIso,
    users,
    usersWeek,
    workers,
    vacancies,
    gov,
    masters,
    companies,
    applications,
    hired,
    reports,
    rejected,
    weekly: weeks.map((w, i) => ({ from: w.from, count: perWeek[i] ?? null })),
  };
}

// E2E stend: MARKET_CACHE_SECONDS=0 — keshsiz (bozor paneli bilan bir xil qoida)
const NO_CACHE = process.env.MARKET_CACHE_SECONDS === "0";
const cached = unstable_cache(load, ["open-stats-v1"], { revalidate: 3600, tags: ["open-stats"] });

/** Xato bo'lsa — null: sahifa «hozir o'qib bo'lmadi» deydi, raqam o'ylab topilmaydi */
export const getOpenStats = cache(async (): Promise<OpenStats | null> => {
  try {
    return NO_CACHE ? await load() : await cached();
  } catch (error) {
    console.warn("[open-stats]", error instanceof Error ? error.message : error);
    return null;
  }
});
