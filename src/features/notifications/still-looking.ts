import "server-only";

import { revalidateTag } from "next/cache";
import { editBotMessage, escapeHtml, miniAppBaseUrl, sendTelegramMessage, type InlineKeyboard } from "@/lib/telegram/bot";
import { PUBLIC_FEED_TAG } from "@/lib/supabase/public";
import { trackServer } from "@/features/analytics/server";
import type { createAdminClient } from "@/lib/supabase/admin";

/**
 * 0104 · «Hali ish qidiryapsizmi?» (ega, 2026-12-08: "ishchilar e'lonlari ish topmaguncha tursin").
 * Ishchi e'loni muddatsiz; 14 kunda bir marta egasidan so'raladi. Telegram'da xabar ostida ikkita tugma:
 *   «✅ Ha, qidiryapman» (sl:y) — e'lonlar turadi;  «🎉 Ishga joylashdim» (sl:f) — barcha ochiq e'lonlari yopiladi.
 * Bosilganda bot o'sha xabarni javob bilan almashtiradi (tugmalar yo'qoladi). Ilovada — «E'lonlarim»dagi karta.
 */

type AdminClient = ReturnType<typeof createAdminClient>;
type TFunction = (key: string, params?: Record<string, string | number>) => string;

/** callback_data: "sl:y" | "sl:f" */
export const STILL_LOOKING_CALLBACK = /^sl:(y|f)$/;
export const STILL_LOOKING_DAYS_DEFAULT = 14;

/** Savol xabari ostidagi tugmalar */
export function stillLookingKeyboard(t: TFunction, openUrl: string): InlineKeyboard {
  return {
    inline_keyboard: [
      [{ text: t("notifications.still_looking.btn_yes"), callback_data: "sl:y" }],
      [{ text: t("notifications.still_looking.btn_found"), callback_data: "sl:f" }],
      [{ text: t("notifications.still_looking.btn_open"), web_app: { url: openUrl } }],
    ],
  };
}

export interface StillLookingResult {
  answer: "looking" | "found";
  closed: number;
  open: number;
}

/** Bot tugmasi bosildi: javob saqlanadi va xabar natija bilan almashtiriladi */
export async function handleStillLookingCallback(opts: {
  admin: AdminClient;
  chatId: number;
  messageId: number | null;
  /** telegram_accounts.profile_id — kim bosgani (Telegram hisobi orqali) */
  profileId: string | null | undefined;
  choice: "y" | "f";
  t: TFunction;
}): Promise<StillLookingResult | null> {
  const { admin, chatId, messageId, profileId, choice, t } = opts;
  const k = (key: string, params?: Record<string, string | number>) => escapeHtml(t(`notifications.still_looking.${key}`, params));
  const listings = (closed = false) => `${miniAppBaseUrl()}/cabinet/elonlar${closed ? "?holat=yakunlangan" : ""}`;
  const openButton = (closed = false): InlineKeyboard => ({ inline_keyboard: [[{ text: t("notifications.still_looking.btn_open"), web_app: { url: listings(closed) } }]] });
  // savol matni qoladi, ostiga javob yoziladi; tugmalar olib tashlanadi (yoki «E'lonlarim» qoladi)
  const reply = async (body: string, keyboard: InlineKeyboard = { inline_keyboard: [] }) => {
    const html = `<b>${k("title")}</b>\n\n${body}`;
    const edited = messageId ? await editBotMessage(chatId, messageId, html, keyboard) : null;
    if (!edited) await sendTelegramMessage(chatId, html, keyboard.inline_keyboard.length ? keyboard : undefined);
  };

  if (!profileId) {
    await reply(k("failed"));
    return null;
  }
  const { data, error } = await admin.rpc("answer_still_looking_for", { p_profile_id: profileId, p_answer: choice === "f" ? "found" : "looking" });
  if (error || !data) {
    console.error("[still-looking] answer", error?.message ?? "no data");
    await reply(k("failed"), openButton());
    return null;
  }
  const r = data as unknown as StillLookingResult;

  if (choice === "f") {
    if (r.closed > 0) {
      revalidateTag(PUBLIC_FEED_TAG, "max"); // bosh sahifadagi "Yangi ishchilar" keshi
      await trackServer("outcome_found_job", profileId);
      await trackServer("outcome_report", profileId, { kind: "found_job", source: "telegram" });
      await reply(k("done_found"), openButton(true));
    } else await reply(k("none_open"), openButton());
    return r;
  }
  if (r.open > 0) {
    const { data: setting } = await admin.from("app_settings").select("value").eq("key", "still_looking_days").maybeSingle();
    const days = Number(setting?.value) || STILL_LOOKING_DAYS_DEFAULT;
    await reply(k("done_yes", { days }));
  } else await reply(k("none_open"), openButton());
  return r;
}
