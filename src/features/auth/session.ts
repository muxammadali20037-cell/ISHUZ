import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type AppRole = Database["public"]["Enums"]["app_role"];

export interface SessionContext {
  userId: string;
  profile: Profile;
  roles: AppRole[];
  workerId: string | null;
  workerOnboarded: boolean;
  employerId: string | null;
  employerOnboarded: boolean;
  companyId: string | null;
  isAdmin: boolean;
  adminRole: Database["public"]["Enums"]["admin_role"] | null;
  activeRole: AppRole | null;
}

/**
 * Faqat kirgan foydalanuvchi ID'si — JWT imzosi tekshiriladi, profil bazadan o'qilmaydi (statistika hodisalari kabi yengil
 * so'rovlar uchun). Bloklangan foydalanuvchi ham ID qaytaradi: bu yerda ruxsat tekshirilmaydi.
 */
export const getSessionUserId = cache(async (): Promise<string | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  return claims?.claims?.sub ?? null;
});

/**
 * Joriy sessiya konteksti (bitta so'rov davomida keshlanadi).
 * Login bo'lmasa null.
 */
export const getSession = cache(async (): Promise<SessionContext | null> => {
  const supabase = await createClient();
  // JWT imzosi tekshiriladi (asimmetrik kalitda lokal — har sahifada Auth serveriga so'rov yo'q)
  const { data: claims } = await supabase.auth.getClaims();
  const sub = claims?.claims?.sub;
  if (!sub) return null;
  const user = { id: sub };

  // bitta so'rov (2026-12-01, ega: "baza sekin"): profil va unga bog'liq qatorlar — PostgREST ichma-ich tanlovi bilan. Avval 5 ta
  // alohida so'rov edi; kichik bazada har bosishda 5 × N ulanish navbatga turib qolardi. RLS har jadvalga avvalgidek qo'llanadi.
  // Har bog'lanishda aniq FK ko'rsatiladi: saved_workers kabi oraliq jadvallar orqali ikkinchi yo'l ham bor (PGRST201).
  const { data: row } = await supabase
    .from("profiles")
    .select(
      "*, user_roles!user_roles_profile_id_fkey(role), worker_profiles!worker_profiles_profile_id_fkey(id, onboarding_completed_at, is_primary), employer_profiles!employer_profiles_profile_id_fkey(id, onboarding_completed_at, company_id), admin_users!admin_users_profile_id_fkey(role, is_active)",
    )
    .eq("id", user.id)
    .maybeSingle();

  if (!row) return null;
  const { user_roles, worker_profiles, employer_profiles, admin_users, ...profile } = row;
  const one = <T,>(x: T | T[] | null | undefined): T | null => (Array.isArray(x) ? (x[0] ?? null) : (x ?? null));
  const roles = (user_roles ?? []).map((r) => r.role);
  // 0086: bir kishida bir nechta ishchi e'loni — "mening ishchi profilim" (arizalar, takliflar, rezyume) — asosiy qator
  const worker = (worker_profiles ?? []).find((w) => w.is_primary) ?? null;
  const employer = one(employer_profiles);
  const admin = one(admin_users);
  const activeRole = profile.active_role ?? (roles.includes("worker") ? "worker" : roles.includes("employer") ? "employer" : null);

  return {
    userId: user.id,
    profile,
    roles,
    workerId: worker?.id ?? null,
    workerOnboarded: !!worker?.onboarding_completed_at,
    employerId: employer?.id ?? null,
    employerOnboarded: !!employer?.onboarding_completed_at,
    companyId: employer?.company_id ?? null,
    isAdmin: !!admin?.is_active,
    adminRole: admin?.is_active ? admin.role : null,
    activeRole,
  };
});

/** Login majburiy; bo'lmasa /auth ga yo'naltiradi */
export async function requireSession(next?: string): Promise<SessionContext> {
  const session = await getSession();
  if (!session) redirect(`/auth${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  if (session.profile.is_blocked) redirect("/blocked");
  return session;
}

/** Ish qidiruvchi profili bor (tezkor arizadan keyin to'ldirilmagan bo'lishi ham mumkin) — arizalar sahifalari uchun */
export async function requireWorkerProfile(next?: string): Promise<SessionContext & { workerId: string }> {
  const session = await requireSession(next);
  if (!session.workerId) redirect("/onboarding/worker");
  return session as SessionContext & { workerId: string };
}

/** Ish qidiruvchi profili tugallangan bo'lishi shart */
export async function requireWorker(next?: string): Promise<SessionContext & { workerId: string }> {
  const session = await requireSession(next);
  if (!session.workerId || !session.workerOnboarded) redirect("/onboarding/worker");
  return session as SessionContext & { workerId: string };
}

/** Ish beruvchi profili tugallangan bo'lishi shart */
export async function requireEmployer(next?: string): Promise<SessionContext & { employerId: string }> {
  const session = await requireSession(next);
  if (!session.employerId || !session.employerOnboarded) redirect("/onboarding/employer");
  return session as SessionContext & { employerId: string };
}

export async function requireAdmin(): Promise<SessionContext> {
  const session = await requireSession("/admin");
  if (!session.isAdmin) redirect("/");
  return session;
}
