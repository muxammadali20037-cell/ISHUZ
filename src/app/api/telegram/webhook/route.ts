import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { answerCallback, editBotMessage, escapeHtml, openAppKeyboard, removeKeyboard, sendTelegramMessage, shareContactKeyboard, syncBotMenuButtonOnce, type InlineKeyboard } from "@/lib/telegram/bot";
import { makeT } from "@/lib/i18n/translate";
import { formatPhone } from "@/lib/format/core";
import { parseBotCommand, resolveTelegramLocale, telegramUpdateSchema } from "@/features/notifications/telegram";
import { sendTelegramHtml } from "@/features/notifications/telegram-dispatch";
import { miniAppBaseUrl } from "@/lib/telegram/bot";
import { ensureTelegramProfile, normalizeContactPhone } from "@/features/auth/telegram-session";
import { WEB_LOGIN_CALLBACK, WEB_LOGIN_START_PREFIX, WEB_LOGIN_TOKEN, sha256hex } from "@/features/auth/telegram-web-login";
import { createSiteHandoff } from "@/features/auth/telegram-web-handoff";
import { safeInternalPath } from "@/lib/security/safe-path";
import { continueAfterPhone, handleBotCallback, handleBotText, sendCvPdf, sendLanguagePicker, sendMatchingJobs, type BotCtx } from "@/features/bot/cv-bot";
import { continuePostAfterContact, handlePostCallback, handlePostCaption, handlePostText, publishSiteDraft, sendStartMenu, startWorkerAd } from "@/features/bot/post-bot";
import { SITE_POST_START_PREFIX } from "@/features/post/bot-handoff";
import { STILL_LOOKING_CALLBACK, handleStillLookingCallback } from "@/features/notifications/still-looking";
import { logSecurityEvent } from "@/lib/security/events";
import { reportError } from "@/lib/monitoring";
import type { createAdminClient as CreateAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function secretMatches(header: string | null, secret: string): boolean {
  if (!header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

const UZ_PHONE = /^\+998\d{9}$/;

type Admin = ReturnType<typeof CreateAdmin>;
type TT = (key: string, params?: Record<string, string | number>) => string;
/** bog'lash tokeni (base64url, 43 belgi) — callback_data 64 bayt chegarasiga sig'adi */
const LINK_TOKEN = /^[A-Za-z0-9_-]{16,56}$/;

function linkHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * /start sub_<token> yoki "lnk:<token>" tugmasi: hisobni Telegram'ga bog'lash.
 * 1-qadam (preview): token ishlatilmaydi — qaysi hisob ekani (niqoblangan ism) ko'rsatilib, tasdiq so'raladi.
 * 2-qadam (confirm): token bir martalik iste'mol qilinadi; avvalgi Telegram bo'lsa — unga ogohlantirish yuboriladi.
 */
async function handleLink(admin: Admin, chatId: number, from: { id: number; username?: string; first_name?: string; last_name?: string; language_code?: string }, token: string, confirm: boolean, tt: TT) {
  const hash = linkHash(token);
  if (!confirm) {
    const { data: pv, error: pvErr } = await admin.rpc("preview_telegram_link_token", { p_token_hash: hash, p_telegram_user_id: from.id });
    // 0056 qo'llanmagan baza: eski bir bosqichli bog'lash (tasdiqsiz)
    if (pvErr?.code === "PGRST202" || pvErr?.code === "42883") return handleLink(admin, chatId, from, token, true, tt);
    const r = (pv ?? {}) as { status?: string; name?: string; replaces_other?: boolean };
    if (r.status === "ok" || r.status === "already_linked") {
      const text = `${tt("link_confirm", { name: escapeHtml(r.name ?? "—") })}${r.replaces_other ? `\n\n${tt("link_confirm_replace")}` : ""}`;
      const keyboard: InlineKeyboard = {
        inline_keyboard: [[{ text: `✅ ${tt("link_confirm_button")}`, callback_data: `lnk:${token}` }], [{ text: tt("link_cancel_button"), callback_data: "lnkx" }]],
      };
      await sendTelegramMessage(chatId, text, keyboard);
      return;
    }
    const key = r.status === "used" ? "link_used" : r.status === "expired" ? "link_expired" : r.status === "linked_elsewhere" ? "link_elsewhere" : "link_invalid";
    await sendTelegramMessage(chatId, tt(key));
    return;
  }
  const { data: res } = await admin.rpc("consume_telegram_link_token", {
    p_token_hash: hash, p_telegram_user_id: from.id, p_username: from.username ?? undefined,
    p_first_name: from.first_name ?? undefined, p_last_name: from.last_name ?? undefined, p_language: from.language_code ?? undefined,
  });
  const r = (res ?? {}) as { status?: string; profile_id?: string; role?: string | null; previous_telegram_user_id?: number | null };
  if (r.status === "linked" && r.profile_id) {
    const { data: prof } = await admin.from("profiles").select("locale").eq("id", r.profile_id).maybeSingle();
    const t2 = makeT(resolveTelegramLocale([prof?.locale, from.language_code]));
    const text = escapeHtml(t2("notifications.telegram.link_ok")) + (r.role ? `\n${escapeHtml(t2(`notifications.telegram.subscribed_${r.role}`))}` : "");
    const sent = await sendTelegramHtml(chatId, text, {
      inline_keyboard: [[{ text: t2("notifications.telegram.settings_button"), web_app: { url: `${miniAppBaseUrl()}/cabinet/alerts` } }]],
    });
    if (sent.ok) await admin.rpc("confirm_match_subscription", { p_profile_id: r.profile_id, p_role: r.role ?? "" });
    // avvalgi Telegram egasi xabardor qilinadi (begona odam bog'lagan bo'lsa — darhol biladi)
    if (r.previous_telegram_user_id && r.previous_telegram_user_id !== from.id) {
      await sendTelegramHtml(r.previous_telegram_user_id, `⚠️ ${escapeHtml(t2("notifications.telegram.relinked_old"))}`).catch(() => null);
    }
    await phoneAfterLink(admin, chatId, from.id, r.profile_id, t2);
    return;
  }
  const key = r.status === "used" ? "link_used" : r.status === "expired" ? "link_expired" : r.status === "linked_elsewhere" ? "link_elsewhere" : "link_invalid";
  await sendTelegramMessage(chatId, tt(key));
}

/**
 * Bog'langandan keyin: profilda telefon yo'q bo'lsa (Google orqali kirgan ishchi telefon qadamida — ega, 2026-11-30, SMS
 * provayder yo'q) — Telegram allaqachon bilgan raqam darhol yoziladi, bilmasa «📱 Raqamni yuborish» so'raladi (kontakt
 * kelgach `message.contact` yozadi). Sayt raqam paydo bo'lguncha kutadi (TelegramBotPhone).
 */
async function phoneAfterLink(admin: Admin, chatId: number, telegramUserId: number, profileId: string, t: ReturnType<typeof makeT>) {
  const [{ data: own }, { data: tg }] = await Promise.all([
    admin.from("profile_contacts").select("phone").eq("profile_id", profileId).maybeSingle(),
    admin.from("telegram_accounts").select("phone").eq("telegram_user_id", telegramUserId).maybeSingle(),
  ]);
  if (own?.phone) return;
  const known = tg?.phone ?? null;
  if (known && UZ_PHONE.test(known)) {
    const { data: taken } = await admin.from("profile_contacts").select("profile_id").eq("phone", known).maybeSingle();
    if (!taken) {
      await admin.from("profile_contacts").update({ phone: known, phone_verified_at: new Date().toISOString() }).eq("profile_id", profileId);
      await sendTelegramMessage(chatId, escapeHtml(t("notifications.telegram.phone_linked", { phone: formatPhone(known) })));
      return;
    }
  }
  await sendTelegramMessage(chatId, escapeHtml(t("notifications.telegram.share_phone_for_profile")), shareContactKeyboard(t("notifications.telegram.share_phone_button")));
}

/**
 * Telegram orqali kodsiz kirish (0085; ega, 2026-11-18: "kod terib yurmasin"). /start w_<token> — qaysi brauzer
 * so'rayotgani ko'rsatilib, "✅ Kirish" so'raladi (begona havola orqali tasodifan kirib yuborilmasin).
 */
async function previewWebLogin(admin: Admin, chatId: number, token: string, tt: TT) {
  const { data, error } = WEB_LOGIN_TOKEN.test(token) ? await admin.rpc("telegram_web_login_preview", { p_token_hash: sha256hex(token) }) : { data: null, error: null };
  const r = data?.[0];
  if (!error && r?.status === "ok" && r.id) {
    const text = `${tt("web_login_confirm", { device: r.user_agent ?? "—" })}\n\n${tt("web_login_warning")}`;
    await sendTelegramMessage(chatId, text, {
      inline_keyboard: [[{ text: `✅ ${tt("web_login_button")}`, callback_data: `wl:${r.id}` }], [{ text: tt("link_cancel_button"), callback_data: "wlx" }]],
    });
    return;
  }
  const key = r?.status === "used" ? "web_login_used" : r?.status === "expired" ? "web_login_expired" : "web_login_invalid";
  await sendTelegramMessage(chatId, tt(key));
}

/**
 * "✅ Kirish" bosildi: profil (yangi bo'lsa yaratiladi) va so'rov tasdiqlanadi — brauzer o'zi kiradi.
 * Muvaffaqiyatda o'sha xabar o'zgartiriladi (eski "Kirish"/"Bekor qilish" tugmalari qolmasin): "Tasdiqlandi" va pastda
 * "Ochish" — SAYT ochiladi va o'sha brauzer ham kirgan bo'ladi (bir martalik havola; ega, 2026-11-20 kechqurun: "Ochish
 * bosilsa saytga olib borsin", Mini App emas). Havola yaratilmasa — avvalgidek Mini App tugmasi.
 */
async function confirmWebLogin(admin: Admin, chatId: number, messageId: number | undefined, from: { id: number; username?: string; first_name?: string; last_name?: string; language_code?: string }, id: string, locale: Parameters<typeof ensureTelegramProfile>[2], blockedText: string, tt: TT) {
  const profileId = await ensureTelegramProfile(admin, from, locale);
  const { data: prof } = await admin.from("profiles").select("is_blocked").eq("id", profileId).maybeSingle();
  if (prof?.is_blocked) {
    await sendTelegramMessage(chatId, escapeHtml(blockedText));
    return;
  }
  const { data: status } = await admin.rpc("telegram_web_login_confirm", { p_id: id, p_telegram_user_id: from.id, p_profile_id: profileId });
  if (status === "ok") {
    // "Ochish" — saytni ochadi va o'sha brauzerni ham kiritadi (bir martalik havola); bo'lmasa — avvalgidek Mini App.
    // Kirish so'ralgan sahifa (0106, masalan mehmonning joylanmagan e'loni) — o'sha sahifa ochiladi, bosh chat emas
    const { data: req } = await admin.from("telegram_web_logins").select("next_path").eq("id", id).maybeSingle();
    const site = await createSiteHandoff(admin, from.id, profileId, safeInternalPath(req?.next_path ?? null, "/chat")).catch(() => null);
    const keyboard: InlineKeyboard = site ? { inline_keyboard: [[{ text: tt("open"), url: site }]] } : openAppKeyboard(tt("open"), "/");
    const edited = messageId ? await editBotMessage(chatId, messageId, tt("web_login_ok"), keyboard) : null;
    if (!edited) await sendTelegramMessage(chatId, tt("web_login_ok"), keyboard);
    return;
  }
  const key = status === "used" ? "web_login_used" : status === "expired" ? "web_login_expired" : "web_login_invalid";
  await sendTelegramMessage(chatId, tt(key));
}

/**
 * Update qayta ishlanmay qoldi: xato logga (monitoring uni ushlaydi) va bazaga yoziladi. Urinishlar qolgan bo'lsa — 500,
 * Telegram update'ni qayta yuboradi; qolmagan bo'lsa (yoki 0075 qo'llanmagan bo'lsa) — 200.
 */
async function webhookFailure(updateId: number, where: string, e: unknown) {
  const message = e instanceof Error ? e.message : String(e);
  await reportError(e, { where: `telegram-webhook:${where}`, extra: { update_id: updateId } });
  let retry = false;
  try {
    const { data, error } = await createAdminClient().rpc("telegram_update_failed", { p_update_id: updateId, p_error: `${where}: ${message}` });
    retry = !error && data === true;
  } catch {
    retry = false;
  }
  return retry ? NextResponse.json({ ok: false, error: "internal", retry: true }, { status: 500 }) : NextResponse.json({ ok: true, error: "internal" });
}

/**
 * Telegram Bot webhook (setWebhook secret_token bilan).
 * /start [login] → salomlashish + "Ilovani ochish" tugmasi; raqam ulanmagan bo'lsa "📱 Raqamni yuborish" (request_contact).
 * contact (faqat o'z raqami) → telegram_accounts.phone — saytda shu raqam bilan kirishda kod bot orqali keladi.
 * /cv, /jobs, /pdf va inline tugmalar (callback_query) → bot ichida CV to'ldirish, PDF, mos ishlar (features/bot).
 * Javob: muvaffaqiyat va e'tiborsiz update — 200. Qayta ishlashda xato — `webhookFailure`: 3 urinishgacha 500 (Telegram
 * qayta yuboradi, update yo'qolmaydi), keyin 200 (bitta buzuq update bot navbatini to'xtatmasin). 0075 migratsiyasi.
 */
export async function POST(req: NextRequest) {
  const { TELEGRAM_WEBHOOK_SECRET } = getServerEnv();
  if (!TELEGRAM_WEBHOOK_SECRET || !secretMatches(req.headers.get("x-telegram-bot-api-secret-token"), TELEGRAM_WEBHOOK_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // Yangi deploydan keyin bot menyusidagi Mini App tugmasi eski manzilda qolib ketmasin
  void syncBotMenuButtonOnce();

  const parsed = telegramUpdateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: true, ignored: "unparsable" });

  // Telegram javobni kutmay qolsa bir update'ni qayta yuboradi — ikkinchi marta qayta ishlanmaydi (idempotent)
  try {
    const { data: first, error } = await createAdminClient().rpc("telegram_update_first_seen", { p_update_id: parsed.data.update_id });
    if (!error && first === false) return NextResponse.json({ ok: true, ignored: "duplicate" });
  } catch {
    // dedupe ishlamasa ham xabar qayta ishlanadi (yo'qotishdan takror yaxshi)
  }

  // ---------- inline tugma ----------
  const callback = parsed.data.callback_query;
  if (callback) {
    const chat = callback.message?.chat;
    if (callback.from.is_bot || !chat || chat.type !== "private" || !callback.data) return NextResponse.json({ ok: true, ignored: "callback" });
    try {
      const admin = createAdminClient();
      const { data: account } = await admin.from("telegram_accounts").select("profile_id, language_code, profiles(locale, is_blocked)").eq("telegram_user_id", callback.from.id).maybeSingle();
      const locale = resolveTelegramLocale([account?.profiles?.locale, account?.language_code, callback.from.language_code]);
      const t = makeT(locale);
      const tt: TT = (key, params) => escapeHtml(t(`notifications.telegram.${key}`, params));
      // Telegram orqali kodsiz kirish (0085)
      if (callback.data === "wlx") {
        await answerCallback(callback.id);
        await sendTelegramMessage(chat.id, tt("web_login_cancelled"));
        return NextResponse.json({ ok: true, callback: "web_login_cancel" });
      }
      const wl = WEB_LOGIN_CALLBACK.exec(callback.data);
      if (wl) {
        await answerCallback(callback.id);
        await confirmWebLogin(admin, chat.id, callback.message?.message_id, callback.from, wl[1]!, locale, t("common.errors.blocked"), tt);
        return NextResponse.json({ ok: true, callback: "web_login" });
      }
      // bog'lashni tasdiqlash / bekor qilish
      if (callback.data === "lnkx") {
        await answerCallback(callback.id);
        await sendTelegramMessage(chat.id, tt("link_cancelled"));
        return NextResponse.json({ ok: true, callback: "link_cancel" });
      }
      if (callback.data.startsWith("lnk:")) {
        await answerCallback(callback.id);
        const token = callback.data.slice(4);
        if (LINK_TOKEN.test(token)) await handleLink(admin, chat.id, callback.from, token, true, tt);
        return NextResponse.json({ ok: true, callback: "link" });
      }
      // bloklangan hisob bot orqali ma'lumot yoza olmaydi
      if (account?.profiles?.is_blocked) {
        await answerCallback(callback.id, t("common.errors.blocked"));
        return NextResponse.json({ ok: true, ignored: "blocked" });
      }
      // «Hali ish qidiryapsizmi?» (0104): «Ha, qidiryapman» / «Ishga joylashdim»
      const stillLooking = STILL_LOOKING_CALLBACK.exec(callback.data);
      if (stillLooking) {
        await answerCallback(callback.id);
        await handleStillLookingCallback({ admin, chatId: chat.id, messageId: callback.message?.message_id ?? null, profileId: account?.profile_id, choice: stillLooking[1] as "y" | "f", t });
        return NextResponse.json({ ok: true, callback: "still_looking" });
      }
      const ctx: BotCtx = { admin, from: callback.from, chatId: chat.id, locale, t };
      // bot orqali e'lon berish / xizmat qidirish (2026-12-24)
      // eski «CV tuzish» / «Qaytadan to'ldirish» tugmalari — endi «O'zim haqimda e'lon» (ega, 2026-12-24: «CV deb turmasin»)
      const data = callback.data === "menu:cv" || callback.data === "cv:restart" ? "p:go:worker" : callback.data;
      if (data.startsWith("p:")) {
        try {
          await handlePostCallback(ctx, data, callback.message?.message_id ?? null);
        } finally {
          await answerCallback(callback.id);
        }
        return NextResponse.json({ ok: true, callback: "post" });
      }
      await handleBotCallback(ctx, callback.id, callback.data, callback.message?.message_id ?? null);
      return NextResponse.json({ ok: true, callback: true });
    } catch (e) {
      return webhookFailure(parsed.data.update_id, "callback", e);
    }
  }

  const message = parsed.data.message;
  if (!message?.from || message.from.is_bot || message.chat.type !== "private") return NextResponse.json({ ok: true, ignored: "not_private_message" });

  const from = message.from;
  const chatId = message.chat.id;
  const command = parseBotCommand(message.text);

  try {
    const admin = createAdminClient();
    const { data: account } = await admin
      .from("telegram_accounts")
      .select("profile_id, language_code, phone, profiles(locale, is_blocked)")
      .eq("telegram_user_id", from.id)
      .maybeSingle();

    const locale = resolveTelegramLocale([account?.profiles?.locale, account?.language_code, from.language_code]);
    const t = makeT(locale);
    const tt = (key: string, params?: Record<string, string | number>) => escapeHtml(t(`notifications.telegram.${key}`, params));
    const bot: BotCtx = { admin, from, chatId, locale, t };

    if (account) {
      await admin
        .from("telegram_accounts")
        .update({ bot_started: true, last_seen_at: new Date().toISOString(), language_code: from.language_code ?? account.language_code, username: from.username ?? null })
        .eq("telegram_user_id", from.id);
    }

    // ---------- /start sub_<token>: xabarnomalar uchun hisobni xavfsiz bog'lash ----------
    // Token bir martalik va 15 daqiqa amal qiladi (faqat xeshi saqlanadi); chat_id tekshirilgan holda bog'lanadi,
    // username orqali emas. Avval qaysi hisob ekani ko'rsatilib tasdiq so'raladi (begona havola orqali tasodifiy bog'lanish yo'q).
    // Obuna faqat bot shu chatga xabar yetkaza olgandan keyin faollashadi.
    if (command?.name === "start" && command.param?.startsWith("sub_")) {
      const token = command.param.slice(4);
      if (LINK_TOKEN.test(token)) await handleLink(admin, chatId, from, token, false, tt);
      else await sendTelegramMessage(chatId, tt("link_invalid"));
      return NextResponse.json({ ok: true, start: "sub" });
    }

    // bloklangan hisob: bot orqali ma'lumot yozish (CV, raqam) yo'q
    if (account?.profiles?.is_blocked) {
      await sendTelegramMessage(chatId, escapeHtml(t("common.errors.blocked")));
      return NextResponse.json({ ok: true, ignored: "blocked" });
    }

    // ---------- /start gp_<kalit>: saytda to'ldirilgan e'lon — «Telegram bot orqali joylash» (2026-12-25) ----------
    if (command?.name === "start" && command.param?.startsWith(SITE_POST_START_PREFIX)) {
      await publishSiteDraft(bot, command.param.slice(SITE_POST_START_PREFIX.length));
      return NextResponse.json({ ok: true, start: "site_post" });
    }

    // ---------- /start w_<token>: saytga kodsiz kirish (0085) ----------
    if (command?.name === "start" && command.param?.startsWith(WEB_LOGIN_START_PREFIX)) {
      await previewWebLogin(admin, chatId, command.param.slice(WEB_LOGIN_START_PREFIX.length), tt);
      return NextResponse.json({ ok: true, start: "web_login" });
    }

    // ---------- kontakt: raqamni ulash ----------
    if (message.contact) {
      if (message.contact.user_id !== from.id) {
        await sendTelegramMessage(chatId, tt("phone_not_own"), shareContactKeyboard(t("notifications.telegram.share_phone_button")));
        return NextResponse.json({ ok: true, contact: "not_own" });
      }
      const phone = normalizeContactPhone(message.contact.phone_number);
      if (!phone) {
        await sendTelegramMessage(chatId, tt("phone_invalid"), removeKeyboard);
        return NextResponse.json({ ok: true, contact: "invalid" });
      }
      const profileId = await ensureTelegramProfile(admin, from, locale);
      const { data: prof } = await admin.from("profiles").select("is_blocked").eq("id", profileId).maybeSingle();
      if (prof?.is_blocked) {
        await sendTelegramMessage(chatId, escapeHtml(t("common.errors.blocked")), removeKeyboard);
        return NextResponse.json({ ok: true, ignored: "blocked" });
      }
      // raqam boshqa (eski) Telegram hisobida bo'lsa — undan olib qo'yiladi (raqam egasi o'zgargan: SIM qayta sotilgan)
      const { data: moved } = await admin
        .from("telegram_accounts")
        .update({ phone: null, phone_shared_at: null })
        .eq("phone", phone)
        .neq("telegram_user_id", from.id)
        .select("profile_id");
      if (moved?.length) {
        await logSecurityEvent({ type: "telegram.phone_moved", severity: "medium", reason: "phone_shared_by_other_account", actorId: profileId, route: "/api/telegram/webhook", details: { from_accounts: moved.length } });
      }
      const { error: phoneErr } = await admin
        .from("telegram_accounts")
        .update({ phone, phone_shared_at: new Date().toISOString(), bot_started: true })
        .eq("telegram_user_id", from.id);
      if (phoneErr) throw new Error(`phone update: ${phoneErr.message}`);

      // profil kontakti bo'sh bo'lsa — Telegram tasdiqlagan raqam bilan to'ldiriladi
      if (UZ_PHONE.test(phone)) {
        const [{ data: own }, { data: taken }] = await Promise.all([
          admin.from("profile_contacts").select("phone").eq("profile_id", profileId).maybeSingle(),
          admin.from("profile_contacts").select("profile_id").eq("phone", phone).maybeSingle(),
        ]);
        if (!own?.phone && !taken) {
          await admin.from("profile_contacts").update({ phone, phone_verified_at: new Date().toISOString() }).eq("profile_id", profileId);
        }
      }

      // bot orqali e'lon telefon savolida bo'lsa — o'sha raqam bilan davom (alohida «raqam ulandi» xabarisiz)
      if (await continuePostAfterContact(bot, phone)) return NextResponse.json({ ok: true, contact: "linked", post: true });
      await sendTelegramMessage(chatId, tt("phone_linked", { phone: formatPhone(phone) }), removeKeyboard);
      // CV oxirgi savolda (telefon) turgan bo'lsa — CV tugatiladi va PDF yuboriladi
      if (await continueAfterPhone(bot)) return NextResponse.json({ ok: true, contact: "linked", cv: true });
      // raqam ulandi — yangi bosh menyu (e'lon berish, ish va xizmat qidirish)
      await sendStartMenu(bot);
      return NextResponse.json({ ok: true, contact: "linked" });
    }

    // ---------- bot ichida CV / ishlar ----------
    if (command?.name === "cv") {
      // /cv — yangi «O'zim haqimda e'lon» (CV so'rovnomasi emas)
      await startWorkerAd(bot);
      return NextResponse.json({ ok: true, command: "cv" });
    }
    if (command?.name === "jobs") {
      await sendMatchingJobs(bot, 0);
      return NextResponse.json({ ok: true, command: "jobs" });
    }
    if (command?.name === "lang") {
      await sendLanguagePicker(bot, "menu");
      return NextResponse.json({ ok: true, command: "lang" });
    }
    if (command?.name === "pdf") {
      await sendCvPdf(bot);
      return NextResponse.json({ ok: true, command: "pdf" });
    }
    if (!command && message.text && (await handleBotText(bot, message.text))) return NextResponse.json({ ok: true, cv: true });
    // bot orqali e'lon berish: joriy savolning javobi yoki menyusiz yozilgan gap («sotuvchi kerak», «usta kerak», «ish kerak»)
    if (!command && message.text && (await handlePostText(bot, message.text))) return NextResponse.json({ ok: true, post: true });
    // «Tayyor e'lonim bor»: e'lon rasm bilan tashlansa — izohi e'lon matni (boshqa paytda rasm izohiga menyu chiqmaydi)
    if (!message.text && message.caption && (await handlePostCaption(bot, message.caption))) return NextResponse.json({ ok: true, post: true });

    // ---------- /start va boshqa matnlar ----------
    // ega (2026-12-24): /start bosilishi bilan — «Ishchi qidiryapman», «Ish qidiryapman», «Xizmatimni reklama qilmoqchiman»,
    // «Xizmat qidiryapman» (+ ilova, kanal, til). Tushunilmagan matnga ham shu menyu.
    const isStart = command?.name === "start";
    await sendStartMenu(bot, { welcome: isStart });

    // saytdan kirish uchun kelgan (/start login): raqam bog'lanmagan bo'lsa — «📱 Raqamni yuborish»
    if (isStart && command?.param === "login") {
      if (account?.phone) await sendTelegramMessage(chatId, tt("phone_already_linked", { phone: formatPhone(account.phone) }));
      else await sendTelegramMessage(chatId, tt("share_phone_prompt"), shareContactKeyboard(t("notifications.telegram.share_phone_button")));
    }

    return NextResponse.json({ ok: true, command: command?.name ?? null, linked: !!account });
  } catch (e) {
    return webhookFailure(parsed.data.update_id, "message", e);
  }
}
