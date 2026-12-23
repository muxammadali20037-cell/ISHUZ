import "server-only";

import { randomBytes } from "node:crypto";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { Locale } from "@/lib/i18n/config";
import { getServerEnv } from "@/lib/env";
import { hitRate } from "@/lib/rate-limit";
import { eskizConfigured } from "@/lib/sms/eskiz";

type AdminClient = ReturnType<typeof createAdminClient>;

/**
 * SMS orqali kirish (ega, 2026-12-23): raqam Telegram'ga ulanmagan bo'lsa — kod SMS bilan (Eskiz). Telegram'ga ulangan
 * raqamga avvalgidek bot orqali (bepul). Kod hisobga emas, raqamga bog'lanadi: tasdiqlangach shu raqam tasdiqlangan
 * profilga kiradi, bunday profil bo'lmasa — yangi hisob ochiladi (raqam tasdiqlangan holda).
 */
export const SMS_DAILY_LIMIT_DEFAULT = 500;
/** Eskiz'da moderatsiyadan o'tadigan shablon (lotin, 1 ta SMS) — Vercel'dagi SMS_LOGIN_TEMPLATE bilan almashtirsa bo'ladi */
export const SMS_LOGIN_TEMPLATE_DEFAULT =
  "ishtopdim.uz saytiga kirish kodi: {code}. Kodni hech kimga bermang.";
/** bitta raqamga va bitta IP'ga sutkada (pullik SMS — oddiy kod limitidan qattiqroq) */
export const SMS_PER_PHONE_PER_DAY = 5;
export const SMS_PER_IP_PER_DAY = 10;

export function smsLoginEnabled(): boolean {
  return eskizConfigured();
}

export function smsLoginText(code: string): string {
  return (
    getServerEnv().SMS_LOGIN_TEMPLATE ?? SMS_LOGIN_TEMPLATE_DEFAULT
  ).replaceAll("{code}", code);
}

/** Toshkent bo'yicha bugungi sana (kunlik chek kalitida) */
export function tashkentDay(now = new Date()): string {
  return new Date(now.getTime() + 5 * 3600 * 1000).toISOString().slice(0, 10);
}

export type SmsQuota =
  | { ok: true }
  | {
      ok: false;
      reason: "phone" | "ip" | "daily" | "unavailable";
      count?: number;
      limit?: number;
    };

/**
 * Pullik SMS'dan oldin: raqam (5/sutka), IP (10/sutka) va umumiy kunlik chek (standart 500 — ega tanlagan).
 * Hisoblagich ishlamasa — yuborilmaydi (fail-closed: pul botlarga ketmasin).
 */
export async function smsQuota(
  phoneHash: string,
  ipHash: string,
): Promise<SmsQuota> {
  const [byPhone, byIp] = await Promise.all([
    hitRate(`sms:phone:${phoneHash}`, SMS_PER_PHONE_PER_DAY, 86400),
    hitRate(`sms:ip:${ipHash}`, SMS_PER_IP_PER_DAY, 86400),
  ]);
  if (
    (!byPhone.ok && byPhone.reason === "unavailable") ||
    (!byIp.ok && byIp.reason === "unavailable")
  )
    return { ok: false, reason: "unavailable" };
  if (!byPhone.ok) return { ok: false, reason: "phone" };
  if (!byIp.ok) return { ok: false, reason: "ip" };
  const limit = getServerEnv().SMS_DAILY_LIMIT ?? SMS_DAILY_LIMIT_DEFAULT;
  const day = await hitRate(`sms:day:${tashkentDay()}`, limit, 2 * 86400);
  if (!day.ok)
    return day.reason === "unavailable"
      ? { ok: false, reason: "unavailable" }
      : { ok: false, reason: "daily", count: day.count, limit };
  return { ok: true };
}

/** Raqami tasdiqlangan profil (Telegram, SMS yoki boshqa yo'l bilan) */
export async function findVerifiedPhoneProfile(
  admin: AdminClient,
  phone: string,
): Promise<string | null> {
  const { data } = await admin
    .from("profile_contacts")
    .select("profile_id")
    .eq("phone", phone)
    .not("phone_verified_at", "is", null)
    .maybeSingle();
  return data?.profile_id ?? null;
}

export class PhoneTakenError extends Error {
  constructor() {
    super("phone_taken");
    this.name = "PhoneTakenError";
  }
}

/**
 * SMS kodi tasdiqlangach: raqami tasdiqlangan profil — o'sha; yo'q bo'lsa — yangi hisob (texnik email tasodifiy, oldindan
 * band qilib bo'lmaydi) va raqam tasdiqlangan holda yoziladi. Raqam tasdiqlanmagan holda boshqa profilda bo'lsa — kirilmaydi
 * (begona hisobga tushib qolmaslik uchun). Parallel ikki kirish — bittasi yaratadi, ikkinchisi o'shani topadi.
 */
export async function ensurePhoneProfile(
  admin: AdminClient,
  phone: string,
  locale: Locale | undefined,
): Promise<{ id: string; created: boolean }> {
  const existing = await findVerifiedPhoneProfile(admin, phone);
  if (existing) return { id: existing, created: false };
  const { data: holder } = await admin
    .from("profile_contacts")
    .select("profile_id")
    .eq("phone", phone)
    .maybeSingle();
  if (holder) throw new PhoneTakenError();

  const email = `phone_${randomBytes(9).toString("hex")}@phone.ishuz.local`;
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    app_metadata: { phone_login: true },
    user_metadata: { first_name: "", last_name: "", locale: locale ?? "uz" },
  });
  if (error || !created?.user)
    throw new Error(`createUser: ${error?.message ?? "no user"}`);
  const id = created.user.id;
  const { data: set, error: setErr } = await admin
    .from("profile_contacts")
    .update({ phone, phone_verified_at: new Date().toISOString() })
    .eq("profile_id", id)
    .select("profile_id");
  if (setErr || !set?.length) {
    await admin.auth.admin.deleteUser(id).catch(() => undefined);
    const again = await findVerifiedPhoneProfile(admin, phone);
    if (again) return { id: again, created: false };
    throw new Error(`profile_contacts phone: ${setErr?.code ?? "no row"}`);
  }
  return { id, created: true };
}
