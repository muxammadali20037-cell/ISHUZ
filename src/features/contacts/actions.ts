"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import type { ActionResult } from "@/features/auth/actions";
import { getSession } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";

const KNOWN = ["contact_hidden", "declined_recently", "rate_limited", "blocked", "forbidden", "not_authenticated"] as const;

function code(message: string): string {
  return KNOWN.find((k) => message.includes(k)) ?? "generic";
}

/** Telefon raqamini so'rash (egasiga bildirishnoma boradi). Holat: allowed | pending */
export async function requestContact(input: unknown): Promise<ActionResult<{ status: string }>> {
  const parsed = z.object({ profileId: z.string().uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const session = await getSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_contact", { p_owner: parsed.data.profileId });
  if (error) return { ok: false, error: code(error.message) };
  return { ok: true, data: { status: data ?? "pending" } };
}

/** Egasi: so'rovga ruxsat berish yoki rad etish */
export async function respondContactRequest(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ id: z.string().uuid(), approve: z.boolean() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const session = await getSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_contact_request", { p_request_id: parsed.data.id, p_approve: parsed.data.approve });
  if (error) return { ok: false, error: code(error.message) };
  revalidatePath("/settings");
  return { ok: true };
}

/** Joriy foydalanuvchining tasdiqlangan telefoni (Telegram "Raqamni ulashish"dan keyin webhook yozadi — mijoz shuni kutadi) */
export async function getMyPhone(): Promise<string | null> {
  const session = await getSession();
  if (!session) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profile_contacts").select("phone").eq("profile_id", session.userId).maybeSingle();
  return data?.phone ?? null;
}

/**
 * Brauzerda (Telegram ilovasidan tashqarida) telefonni tasdiqlash: bir martalik /start havolasi (15 daqiqa, faqat xeshi
 * bazada — 0051 create_telegram_link_token, rolsiz: obuna emas, faqat bog'lash). Bot avval qaysi hisob ekanini ko'rsatib
 * tasdiq so'raydi, so'ng raqam so'raydi («📱 Raqamni yuborish») — Telegram tasdiqlagan raqam profilga yoziladi.
 * SMS provayder yo'q (ega, 2026-11-30: SMS yo'li doim xato berardi — Google orqali kirganlar telefon qadamida qolib ketardi).
 */
export async function telegramPhoneLink(): Promise<ActionResult<{ url: string }>> {
  const session = await getSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  const { TELEGRAM_BOT_USERNAME } = getServerEnv();
  if (!TELEGRAM_BOT_USERNAME) return { ok: false, error: "generic" };
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token).digest("hex");
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_telegram_link_token", { p_token_hash: hash });
  if (error) return { ok: false, error: /rate_limited/.test(error.message) ? "rate_limited" : code(error.message) };
  return { ok: true, data: { url: `https://t.me/${TELEGRAM_BOT_USERNAME.replace(/^@/, "")}?start=sub_${token}` } };
}
