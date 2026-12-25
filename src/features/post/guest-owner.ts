import "server-only";

import { randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { newSecret, sha256hex } from "@/features/auth/telegram-web-login";
import { allowRate } from "@/lib/rate-limit";
import { clientIp, ipBucket, subjectHash } from "@/lib/security/request";
import { getLocale } from "@/lib/i18n/server";
import { getSession } from "@/features/auth/session";
import type { ActionResult } from "@/features/auth/actions";
import { AccountBlockedError } from "@/features/auth/telegram-session";
import { withUserClient, type UserDb } from "@/features/bot/user-client";

type Admin = ReturnType<typeof createAdminClient>;

/**
 * Kirmasdan e'lon joylash (ega, 2026-12-25: «kirish so'ralganda ko'p odam tashlab chiqib ketyapti — kirmasdan joylay versin»).
 * Mehmon «Joylash»ni bosganda e'lon yengil «mehmon hisobi» nomidan joylanadi: auth foydalanuvchisi (texnik manzil,
 * app_metadata.guest) — brauzerga sessiya BERILMAYDI, faqat httpOnly cookie'dagi kalit (`<id>.<sir>`, bazada — sirning
 * xeshi app_metadata.guest_hash'da). Shu brauzerdan keyingi e'lonlar ham shu hisobga tushadi; kishi keyinroq Telegram, Google
 * yoki telefon bilan kirsa — e'lonlari o'z hisobiga ko'chiriladi (claim_guest_listings, 0115) va mehmon hisobi o'chiriladi.
 */
export const GUEST_COOKIE = "ib_gp";
const GUEST_COOKIE_RE = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{43})$/;
const GUEST_MAX_AGE = 60 * 60 * 24 * 365;
const GUEST_DOMAIN = "guest.ishuz.local";
/** bitta IP'dan soatiga mehmon e'lonlari (kirgan foydalanuvchida — 20) */
const GUEST_PUBLISH_PER_IP_HOUR = 8;
/** bitta IP'dan kuniga yangi mehmon hisoblari (operator NAT ortida ko'p odam bo'lishi mumkin — juda past emas) */
const NEW_GUESTS_PER_IP_DAY = 12;

export function guestEmail(): string {
  return `guest_${randomBytes(9).toString("hex")}@${GUEST_DOMAIN}`;
}

export function isGuestEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase().endsWith(`@${GUEST_DOMAIN}`);
}

export function parseGuestCookie(raw: string | null | undefined): { id: string; secret: string } | null {
  const m = GUEST_COOKIE_RE.exec(raw ?? "");
  return m ? { id: m[1]!, secret: m[2]! } : null;
}

function sameHex(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

/** cookie'dagi kalit haqiqiy mehmon hisobiniki bo'lsa — uning id'si (aks holda null; kalit tekshirilmasdan hech narsa berilmaydi) */
export async function verifiedGuestId(admin: Admin, raw: string | null | undefined): Promise<string | null> {
  const c = parseGuestCookie(raw);
  if (!c) return null;
  const { data, error } = await admin.auth.admin.getUserById(c.id);
  const meta = data?.user?.app_metadata as { guest?: unknown; guest_hash?: unknown } | undefined;
  if (error || meta?.guest !== true || typeof meta.guest_hash !== "string") return null;
  return sameHex(sha256hex(c.secret), meta.guest_hash) ? c.id : null;
}

function cookieSecure(host: string | null): boolean {
  return process.env.NODE_ENV === "production" && !/^(localhost|127\.0\.0\.1)(:|$)/.test(host ?? "");
}

export type GuestOwnerResult = { ok: true; id: string } | { ok: false; error: "rate_limited" | "unavailable" };

/**
 * Shu brauzerning mehmon hisobi: bor bo'lsa — o'sha, yo'q bo'lsa yangisi yaratiladi va kaliti cookie'ga yoziladi.
 * Faqat Server Action / Route Handler ichida (cookie yoziladi).
 */
export async function ensureGuestOwner(admin: Admin, who: { firstName?: string | null; lastName?: string | null; locale: string }): Promise<GuestOwnerResult> {
  const [jar, h] = await Promise.all([cookies(), headers()]);
  const existing = await verifiedGuestId(admin, jar.get(GUEST_COOKIE)?.value);
  if (existing) return { ok: true, id: existing };
  if (!(await allowRate(`guest_owner:${subjectHash("ip", ipBucket(clientIp(h)))}`, NEW_GUESTS_PER_IP_DAY, 86400))) return { ok: false, error: "rate_limited" };
  const secret = newSecret();
  const { data, error } = await admin.auth.admin.createUser({
    email: guestEmail(),
    email_confirm: true,
    app_metadata: { guest: true, guest_hash: sha256hex(secret) },
    user_metadata: { first_name: who.firstName?.trim() ?? "", last_name: who.lastName?.trim() ?? "", locale: who.locale, guest: true },
  });
  if (error || !data?.user) {
    console.error(JSON.stringify({ guest_owner_error: error?.message?.slice(0, 120) ?? "no_user" }));
    return { ok: false, error: "unavailable" };
  }
  jar.set(GUEST_COOKIE, `${data.user.id}.${secret}`, { httpOnly: true, secure: cookieSecure(h.get("host")), sameSite: "lax", path: "/", maxAge: GUEST_MAX_AGE });
  return { ok: true, id: data.user.id };
}

/**
 * Kirish muvaffaqiyatli bo'lgach: shu brauzerda mehmon sifatida joylangan e'lonlar endi kirgan hisobga ko'chiriladi,
 * mehmon hisobi o'chiriladi va cookie tozalanadi. Hech qachon kirishni to'xtatmaydi (xato — faqat jurnalda).
 */
export async function claimGuestListings(admin: Admin, ownerId: string): Promise<void> {
  try {
    const jar = await cookies();
    const raw = jar.get(GUEST_COOKIE)?.value;
    if (!raw) return;
    const guestId = await verifiedGuestId(admin, raw);
    if (!guestId || guestId === ownerId) {
      if (!guestId) jar.delete(GUEST_COOKIE);
      return;
    }
    const { data, error } = await admin.rpc("claim_guest_listings", { p_guest: guestId, p_owner: ownerId });
    if (error) {
      console.error(JSON.stringify({ guest_claim_error: error.message.slice(0, 160) }));
      return;
    }
    const res = (data ?? {}) as { ok?: boolean };
    if (!res.ok) return;
    const { error: delErr } = await admin.auth.admin.deleteUser(guestId);
    if (delErr) console.error(JSON.stringify({ guest_delete_error: delErr.message.slice(0, 120) }));
    jar.delete(GUEST_COOKIE);
  } catch (e) {
    console.error(JSON.stringify({ guest_claim_error: e instanceof Error ? e.message.slice(0, 160) : "error" }));
  }
}

/**
 * Mehmon nomidan e'lon yozish: kirgan foydalanuvchi bo'lsa — rad (u odatdagi yo'ldan joylaydi), IP bo'yicha soatlik limit,
 * mehmon hisobi (bor yoki yangi) va uning o'z huquqi bilan qisqa sessiya (bot/user-client) — RLS va bazadagi tekshiruvlar
 * kirgan foydalanuvchidagi kabi ishlaydi. Moderatsiya, kanalga chiqarish va statistika — publish-core'da, odatdagidek.
 */
export async function runAsGuest<T>(
  who: { firstName?: string | null; lastName?: string | null },
  fn: (db: UserDb, ownerId: string) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  if (await getSession()) return { ok: false, error: "already_authenticated" };
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return { ok: false, error: "not_authenticated" };
  const ip = subjectHash("ip", ipBucket(clientIp(await headers())));
  if (!(await allowRate(`guest_publish:${ip}`, GUEST_PUBLISH_PER_IP_HOUR, 3600))) return { ok: false, error: "rate_limited" };
  const admin = createAdminClient();
  const owner = await ensureGuestOwner(admin, { ...who, locale: await getLocale() });
  if (!owner.ok) return { ok: false, error: owner.error === "rate_limited" ? "rate_limited" : "generic" };
  if (!(await allowRate(`publish:${owner.id}`, 20, 3600))) return { ok: false, error: "rate_limited" };
  try {
    return await withUserClient(admin, owner.id, undefined, (db) => fn(db, owner.id));
  } catch (e) {
    if (e instanceof AccountBlockedError) return { ok: false, error: "blocked" };
    console.error(JSON.stringify({ guest_publish_error: e instanceof Error ? e.message.slice(0, 160) : "error" }));
    return { ok: false, error: "generic" };
  }
}
