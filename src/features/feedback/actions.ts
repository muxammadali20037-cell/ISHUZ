"use server";

import { after } from "next/server";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { allowRate } from "@/lib/rate-limit";
import { clientIp, ipBucket, subjectHash } from "@/lib/security/request";
import { getSessionUserId } from "@/features/auth/session";
import { getLocale } from "@/lib/i18n/server";
import type { ActionResult } from "@/features/auth/actions";
import { feedbackPreview, feedbackSchema, type FeedbackInput, type FeedbackKind } from "./schema";

/** Bir kishi (yoki bitta IP) soatiga ko'pi bilan shuncha xabar */
const PER_HOUR = 5;

/**
 * Taklif yoki shikoyat yuborish (ega, 2026-12-02: "har bitta oynada bo'lsin"). Mehmon ham yuboradi: yozish server kaliti
 * bilan, tezlik cheklovi va spam tuzog'i shu yerda. Yuborilgach adminlarga bildirishnoma (sayt va Telegram).
 */
export async function submitFeedback(input: FeedbackInput): Promise<ActionResult> {
  const parsed = feedbackSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const { kind, message, contact, page, website } = parsed.data;
  // bot: yashirin maydonni to'ldirgan — muvaffaqiyat deb javob beramiz, lekin saqlanmaydi
  if (website) return { ok: true };

  const userId = await getSessionUserId();
  const who = userId ?? subjectHash("ip", ipBucket(clientIp(await headers())));
  if (!(await allowRate(`feedback:${who}`, PER_HOUR, 3600))) return { ok: false, error: "rate_limited" };

  const db = createAdminClient();
  const { data, error } = await db
    .from("feedback")
    .insert({ kind, message, contact, page, locale: await getLocale().catch(() => null), profile_id: userId })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[feedback] insert", error?.message);
    return { ok: false, error: "generic" };
  }
  after(() => notifyAdmins(data.id, kind, message).catch((e) => console.error("[feedback] notify", e instanceof Error ? e.message : e)));
  return { ok: true };
}

/** Faol super_admin / admin (yoki reports.view huquqi berilganlar) — sayt bildirishnomasi; Telegram'ga fon ishi yuboradi */
async function notifyAdmins(id: string, kind: FeedbackKind, message: string) {
  const db = createAdminClient();
  const { data: admins } = await db
    .from("admin_users")
    .select("profile_id, role, permissions, profile:profiles!admin_users_profile_id_fkey(is_blocked)")
    .eq("is_active", true);
  const to = (admins ?? []).filter((a) => {
    const profile = Array.isArray(a.profile) ? a.profile[0] : a.profile;
    return !profile?.is_blocked && (a.role === "super_admin" || a.role === "admin" || (a.permissions ?? []).includes("reports.view"));
  });
  if (!to.length) return;
  await db.from("notifications").insert(
    to.map((a) => ({
      profile_id: a.profile_id,
      type: "system" as const,
      payload: { kind: "feedback", feedback_kind: kind, preview: feedbackPreview(message) },
      link: "/admin/feedback",
      dedupe_key: `fb:${id}:${a.profile_id}`,
    })),
  );
}
