import "server-only";

import { randomBytes } from "node:crypto";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database.types";
import { getServerEnv } from "@/lib/env";
import { sha256hex } from "@/features/auth/telegram-web-login";
import { vacancyListingSchema, workerListingSchema, type VacancyListingInput, type WorkerListingInput } from "./schema";

type Admin = ReturnType<typeof createAdminClient>;

/**
 * «Telegram bot orqali joylash» (ega, 2026-12-25): saytda to'ldirilgan e'lon botga o'tadi va o'sha Telegram hisobi nomidan
 * joylanadi — saytga kirish shart emas. E'lon serverda 1 kun turadi (guest_post_handoffs, 0106 jadvali); havola —
 * `t.me/<bot>?start=gp_<id 32 hex><sir 22>` (Telegram chegarasi: 64 belgi, [A-Za-z0-9_-]). Bazada faqat sirning xeshi;
 * bot olgan zahoti qator o'chiriladi (bir marta).
 */
export const SITE_POST_START_PREFIX = "gp_";
export const SITE_POST_TTL_MS = 24 * 3600 * 1000;
const TOKEN_RE = /^([0-9a-f]{32})([A-Za-z0-9_-]{22})$/;

export type SitePostPayload = { kind: "worker"; input: WorkerListingInput } | { kind: "vacancy"; input: VacancyListingInput };

export function sitePostToken(id: string, secret: string): string {
  return `${id.replace(/-/g, "")}${secret}`;
}

export function parseSitePostToken(raw: string): { id: string; secret: string } | null {
  const m = TOKEN_RE.exec(raw);
  if (!m) return null;
  const h = m[1]!;
  return { id: `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`, secret: m[2]! };
}

/** e'lon botga: havola (bot sozlanmagan yoki baza xatosi — null). Rasm va surat qoralamalari botga o'tmaydi (ular saytdagi egasiniki) */
export async function createBotPostLink(admin: Admin, payload: SitePostPayload): Promise<string | null> {
  const bot = getServerEnv().TELEGRAM_BOT_USERNAME?.replace(/^@/, "");
  if (!bot) return null;
  const clean: SitePostPayload =
    payload.kind === "worker"
      ? { kind: "worker", input: { ...payload.input, imageDraft: null, workerId: null, newListing: true } }
      : { kind: "vacancy", input: { ...payload.input, imageDraft: null, photoPath: null, vacancyId: null } };
  const secret = randomBytes(16).toString("base64url");
  const { data, error } = await admin
    .from("guest_post_handoffs")
    .insert({ secret_hash: sha256hex(secret), answers: clean as unknown as Json })
    .select("id")
    .single();
  if (error || !data) {
    console.error(JSON.stringify({ bot_post_link_error: error?.message?.slice(0, 120) ?? "no_row" }));
    return null;
  }
  void admin
    .from("guest_post_handoffs")
    .delete()
    .lt("created_at", new Date(Date.now() - SITE_POST_TTL_MS).toISOString())
    .then(() => undefined, () => undefined);
  return `https://t.me/${bot}?start=${SITE_POST_START_PREFIX}${sitePostToken(data.id, secret)}`;
}

/** bot: havoladagi e'lon (bir marta; eskirgan, noto'g'ri yoki buzilgan — null) */
export async function claimSitePost(admin: Admin, token: string): Promise<SitePostPayload | null> {
  const t = parseSitePostToken(token);
  if (!t) return null;
  const { data } = await admin
    .from("guest_post_handoffs")
    .delete()
    .eq("id", t.id)
    .eq("secret_hash", sha256hex(t.secret))
    .select("answers, created_at")
    .maybeSingle();
  if (!data || Date.now() - Date.parse(data.created_at) > SITE_POST_TTL_MS) return null;
  const raw = data.answers as { kind?: unknown; input?: unknown } | null;
  if (raw?.kind === "worker") {
    const p = workerListingSchema.safeParse(raw.input);
    return p.success ? { kind: "worker", input: p.data } : null;
  }
  if (raw?.kind === "vacancy") {
    const p = vacancyListingSchema.safeParse(raw.input);
    return p.success ? { kind: "vacancy", input: p.data } : null;
  }
  return null;
}
