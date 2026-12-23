import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerEnv } from "@/lib/env";
import { normalizePhone } from "@/lib/format/phone";
import { makeT } from "@/lib/i18n/translate";
import { LOCALES } from "@/lib/i18n/config";
import { escapeHtml } from "@/lib/telegram/bot";
import { hitRate } from "@/lib/rate-limit";
import { readJsonBody, rejectUnsafeRequest } from "@/lib/security/guard";
import { clientIp, ipBucket, subjectHash } from "@/lib/security/request";
import { requestIdOf } from "@/lib/security/events";
import { activeRestriction, applyRuleHit } from "@/lib/security/restrictions";
import { RULES, blockingError, strongest } from "@/lib/security/rules";
import { sendTelegramHtml } from "@/features/notifications/telegram-dispatch";
import { isTelegramBlockedError, resolveTelegramLocale } from "@/features/notifications/telegram";
import { isStoreReviewPhone } from "@/features/auth/store-review";
import { LOGIN_CODE_RESEND_SECONDS, LOGIN_CODE_TTL_SECONDS, generateLoginCode, hashLoginCode } from "@/features/auth/telegram-session";
import { findVerifiedPhoneProfile, smsLoginEnabled, smsLoginText, smsQuota } from "@/features/auth/sms-login";
import { logSecurityEvent } from "@/lib/security/events";
import { sendSms } from "@/lib/sms/eskiz";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROUTE = "/api/auth/phone-code/send";
/** bir vaqtda amal qiladigan kodlar (qayta yuborish oldingisini bekor qilmaydi — begona odam kodingizni "o'chira" olmaydi) */
const MAX_ACTIVE_CODES = 3;

/**
 * Saytda kirish: 6 xonali kod.
 * - Raqam Telegram'ga ulangan → bot orqali (bepul).
 * - Ulanmagan (yoki bot bloklangan) va SMS sozlangan (Eskiz; ega, 2026-12-23) → SMS. SMS sozlanmagan → 404
 *   telegram_not_linked (UI botni ochishni taklif qiladi, avvalgidek).
 * Limitlar atomik va fail-closed (DB javob bermasa — 503): telefon 6/soat, IP (/64) 30/soat; SMS uchun qo'shimcha —
 * raqam 5/sutka, IP 10/sutka va umumiy kunlik chek (SMS_DAILY_LIMIT, standart 500).
 * Javob: { ok, ttl, channel: "telegram" | "sms" }.
 */
export async function POST(req: NextRequest) {
  const unsafe = rejectUnsafeRequest(req);
  if (unsafe) return unsafe;
  const body = z.object({ phone: z.string().max(32), locale: z.enum(LOCALES).optional() }).safeParse(await readJsonBody(req));
  const phone = body.success ? normalizePhone(body.data.phone) : null;
  if (!phone) return NextResponse.json({ error: "invalid_phone" }, { status: 400 });
  // do'kon tekshiruvchisi: kod yuborilmaydi (doimiy kod — store-review.ts), Telegram kerak emas
  const review = isStoreReviewPhone(phone);
  const { TELEGRAM_BOT_TOKEN } = getServerEnv();
  const sms = smsLoginEnabled();
  if (!TELEGRAM_BOT_TOKEN && !sms && !review) return NextResponse.json({ error: "telegram_not_configured" }, { status: 503 });

  const requestId = requestIdOf(req.headers);
  const ip = ipBucket(clientIp(req.headers));
  const phoneHash = subjectHash("phone", phone);
  const ipHash = subjectHash("ip", ip);

  try {
    // majburiy rejimdagi faol cheklov (kuzatuv rejimida to'xtatmaydi)
    const restriction = strongest(await activeRestriction("phone", phoneHash), await activeRestriction("ip", ipHash));
    const blocked = blockingError(restriction);
    if (blocked) return NextResponse.json({ error: blocked }, { status: 429 });

    const [byPhone, byIp] = await Promise.all([hitRate(`otp:send:phone:${phoneHash}`, 6, 3600), hitRate(`otp:send:ip:${ipHash}`, 30, 3600)]);
    if ("count" in byIp) await applyRuleHit(RULES.otpSendPerIp, byIp.count, { subject: ipHash, subjectHash: ipHash, route: ROUTE, requestId });
    if ((!byPhone.ok && byPhone.reason === "unavailable") || (!byIp.ok && byIp.reason === "unavailable")) {
      return NextResponse.json({ error: "temporarily_unavailable" }, { status: 503 });
    }
    if (!byPhone.ok || !byIp.ok) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    if (review) return NextResponse.json({ ok: true, ttl: LOGIN_CODE_TTL_SECONDS, channel: "telegram" });

    const admin = createAdminClient();
    const { data: account } = await admin
      .from("telegram_accounts")
      .select("telegram_user_id, language_code, profiles(locale, is_blocked)")
      .eq("phone", phone)
      .maybeSingle();
    if (account?.profiles?.is_blocked) return NextResponse.json({ error: "blocked" }, { status: 403 });
    // Telegram'ga ulanmagan (yoki bot sozlanmagan) — SMS; SMS ham yo'q bo'lsa — botga ulashni taklif qilamiz
    let viaSms = !account || !TELEGRAM_BOT_TOKEN;
    if (viaSms && !sms) return NextResponse.json({ error: account ? "telegram_not_configured" : "telegram_not_linked" }, { status: account ? 503 : 404 });
    if (!account) {
      // SMS bilan ochilgan (Telegram'siz) hisob bloklangan bo'lsa — pullik SMS yuborilmaydi
      const owner = await findVerifiedPhoneProfile(admin, phone);
      if (owner) {
        const { data: prof } = await admin.from("profiles").select("is_blocked").eq("id", owner).maybeSingle();
        if (prof?.is_blocked) return NextResponse.json({ error: "blocked" }, { status: 403 });
      }
    }

    const nowIso = new Date().toISOString();
    const { data: active } = await admin
      .from("login_codes")
      .select("id, created_at")
      .eq("phone", phone)
      .is("consumed_at", null)
      .gt("expires_at", nowIso)
      .order("created_at", { ascending: false })
      .limit(MAX_ACTIVE_CODES + 5);
    const list = active ?? [];
    if (list[0] && new Date(list[0].created_at).getTime() > Date.now() - LOGIN_CODE_RESEND_SECONDS * 1000) {
      return NextResponse.json({ error: "wait_before_resend" }, { status: 429 });
    }
    // eng eski ortiqcha kodlar bekor qilinadi (oxirgi MAX_ACTIVE_CODES - 1 tasi + yangisi amal qiladi)
    const stale = list.slice(MAX_ACTIVE_CODES - 1).map((r) => r.id);
    if (stale.length) await admin.from("login_codes").update({ consumed_at: nowIso }).in("id", stale);

    const code = generateLoginCode();
    const expiresAt = new Date(Date.now() + LOGIN_CODE_TTL_SECONDS * 1000).toISOString();
    const ok = (channel: "telegram" | "sms") => NextResponse.json({ ok: true, ttl: LOGIN_CODE_TTL_SECONDS, channel });

    /** SMS: limitlar → kod yoziladi (Telegram hisobi bo'lsa — o'shanga, bo'lmasa raqamga) → Eskiz; yuborilmasa — kod o'chiriladi */
    const viaSmsSend = async () => {
      const quota = await smsQuota(phoneHash, ipHash);
      if (!quota.ok) {
        if (quota.reason === "unavailable") return NextResponse.json({ error: "temporarily_unavailable" }, { status: 503 });
        if (quota.reason === "daily") {
          await logSecurityEvent({ type: "sms.daily_limit", severity: "medium", reason: "sms_daily_limit", route: ROUTE, action: "blocked", requestId, details: { limit: quota.limit ?? null } });
          return NextResponse.json({ error: "sms_limit" }, { status: 429 });
        }
        return NextResponse.json({ error: "rate_limited" }, { status: 429 });
      }
      const { data: smsRow, error: smsErr } = await admin
        .from("login_codes")
        .insert({ telegram_user_id: account?.telegram_user_id ?? null, phone, code_hash: hashLoginCode(phone, code), expires_at: expiresAt, channel: "sms" })
        .select("id")
        .single();
      if (smsErr || !smsRow) throw new Error(`login_codes insert (sms): ${smsErr?.code ?? "unknown"}`);
      const sent = await sendSms(phone, smsLoginText(code));
      if (!sent.ok) {
        await admin.from("login_codes").delete().eq("id", smsRow.id);
        console.warn(`[phone-code send] sms ${sent.error}${sent.detail ? `: ${sent.detail}` : ""}`);
        return NextResponse.json({ error: "otp_send_failed" }, { status: 502 });
      }
      return ok("sms");
    };

    if (viaSms || !account) return await viaSmsSend();

    const { data: row, error: insErr } = await admin
      .from("login_codes")
      .insert({ telegram_user_id: account.telegram_user_id, phone, code_hash: hashLoginCode(phone, code), expires_at: expiresAt })
      .select("id")
      .single();
    if (insErr || !row) throw new Error(`login_codes insert: ${insErr?.code ?? "unknown"}`);

    const locale = resolveTelegramLocale([account.profiles?.locale, body.success ? body.data.locale : null, account.language_code]);
    const t = makeT(locale);
    const html = `🔐 ${escapeHtml(t("notifications.telegram.login_code_title"))}: <code>${code}</code>\n\n${escapeHtml(t("notifications.telegram.login_code_warning"))}`;
    const sent = await sendTelegramHtml(account.telegram_user_id, html);
    if (!sent.ok) {
      await admin.from("login_codes").delete().eq("id", row.id);
      if (isTelegramBlockedError(sent.code, sent.description)) {
        await admin.from("telegram_accounts").update({ bot_started: false }).eq("telegram_user_id", account.telegram_user_id);
        // bot bloklangan — SMS bo'lsa, kod SMS bilan (o'sha Telegram hisobiga kiradi)
        viaSms = sms;
        if (viaSms) return await viaSmsSend();
        return NextResponse.json({ error: "telegram_blocked" }, { status: 409 });
      }
      return NextResponse.json({ error: "otp_send_failed" }, { status: 502 });
    }
    return ok("telegram");
  } catch (e) {
    console.error("[phone-code send]", e instanceof Error ? e.message : "error");
    return NextResponse.json({ error: "otp_send_failed" }, { status: 500 });
  }
}
