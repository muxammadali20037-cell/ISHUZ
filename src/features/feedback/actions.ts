"use server";

import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { cookies, headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { allowRate } from "@/lib/rate-limit";
import { clientIp, ipBucket, subjectHash } from "@/lib/security/request";
import { getSessionUserId } from "@/features/auth/session";
import { getLocale } from "@/lib/i18n/server";
import { ANDROID_APP, APP_COOKIE } from "@/lib/app-platform";
import type { ActionResult } from "@/features/auth/actions";
import type { Json } from "@/types/database.types";
import { feedbackPreview, feedbackSchema, type FeedbackContext, type FeedbackInput, type FeedbackKind } from "./schema";
import { decodeShot } from "./shot-server";

/** Bir kishi (yoki bitta IP) soatiga ko'pi bilan shuncha xabar */
const PER_HOUR = 5;
/** «Joyini ko'rsatish» rasmlari — yopiq bucket (0100), faqat server kaliti */
const BUCKET = "feedback";

/**
 * Taklif yoki shikoyat yuborish (ega, 2026-12-02: "har bitta oynada bo'lsin"). Mehmon ham yuboradi: yozish server kaliti
 * bilan, tezlik cheklovi va spam tuzog'i shu yerda. Yuborilgach adminlarga bildirishnoma (sayt va Telegram).
 * 0100: qurilma, ilova/sayt, ekran, oxirgi xatolar, bosilgan joy va ekran rasmi — odam yozmasa ham nima bo'lgani ko'rinadi.
 */
export async function submitFeedback(input: FeedbackInput): Promise<ActionResult> {
  const parsed = feedbackSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const { kind, message, contact, page, website, shot } = parsed.data;
  // bot: yashirin maydonni to'ldirgan — muvaffaqiyat deb javob beramiz, lekin saqlanmaydi
  if (website) return { ok: true };

  const h = await headers();
  const userId = await getSessionUserId();
  const who = userId ?? subjectHash("ip", ipBucket(clientIp(h)));
  if (!(await allowRate(`feedback:${who}`, PER_HOUR, 3600))) return { ok: false, error: "rate_limited" };

  const context: FeedbackContext & { ua?: string; shot_failed?: boolean } = { ...(parsed.data.context ?? {}) };
  const ua = h.get("user-agent")?.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 200);
  if (ua) context.ua = ua;
  // Android ilova — cookie bo'yicha aniqroq (brauzer o'zi bilmasligi mumkin)
  if ((await cookies()).get(APP_COOKIE)?.value === ANDROID_APP) context.app = "android";

  const db = createAdminClient();
  let shotPath: string | null = null;
  if (shot) {
    const bytes = decodeShot(shot);
    if (!bytes) return { ok: false, error: "image_invalid" };
    const now = new Date();
    const path = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}.jpg`;
    const { error } = await db.storage.from(BUCKET).upload(path, bytes, { contentType: "image/jpeg", upsert: false });
    if (error) {
      // rasm saqlanmasa ham xabar yo'qolmasin
      console.error("[feedback] shot upload", error.message);
      context.shot_failed = true;
    } else shotPath = path;
  }

  const { data, error } = await db
    .from("feedback")
    .insert({
      kind,
      message,
      contact,
      page,
      locale: await getLocale().catch(() => null),
      profile_id: userId,
      context: Object.keys(context).length ? (context as Json) : null,
      shot_path: shotPath,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[feedback] insert", error?.message);
    if (shotPath) await db.storage.from(BUCKET).remove([shotPath]).catch(() => {});
    return { ok: false, error: "generic" };
  }
  const extra = { error: context.error, target: context.target?.label, shot: !!shotPath };
  after(() => notifyAdmins(data.id, kind, message, extra).catch((e) => console.error("[feedback] notify", e instanceof Error ? e.message : e)));
  return { ok: true };
}

/** Faol super_admin / admin (yoki reports.view huquqi berilganlar) — sayt bildirishnomasi; Telegram'ga fon ishi yuboradi */
async function notifyAdmins(id: string, kind: FeedbackKind, message: string, extra: { error?: string; target?: string; shot: boolean }) {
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
      payload: {
        kind: "feedback",
        feedback_kind: kind,
        preview: feedbackPreview(message),
        ...(extra.error ? { error: feedbackPreview(extra.error, 100) } : {}),
        ...(extra.target ? { target: extra.target } : {}),
        ...(extra.shot ? { shot: true } : {}),
      },
      link: "/admin/feedback",
      dedupe_key: `fb:${id}:${a.profile_id}`,
    })),
  );
}
