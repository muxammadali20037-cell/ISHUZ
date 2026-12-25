import "server-only";

import { revalidatePath, revalidateTag } from "next/cache";
import type { Json } from "@/types/database.types";
import { localizedName } from "@/lib/i18n/translate";
import { getServerEnv } from "@/lib/env";
import { formatMoneyShort } from "@/lib/format/core";
import { getCategories, getDistricts, getRegions } from "@/lib/reference";
import { PUBLIC_FEED_TAG } from "@/lib/supabase/public";
import { allowRate } from "@/lib/rate-limit";
import {
  editBotMessage,
  escapeHtml,
  removeKeyboard,
  sendBotMessage,
  webAppUrl,
  type InlineButton,
  type InlineKeyboard,
  type ReplyKeyboard,
} from "@/lib/telegram/bot";
import { ensureTelegramProfile, AccountBlockedError } from "@/features/auth/telegram-session";
import { normalizeText, understandQuery } from "@/features/search/understand";
import { getSearchDictionary } from "@/features/search/dictionary";
import { placeFrom, professionFrom } from "@/features/post/understand-listing";
import { vacancyListingSchema, workerListingSchema } from "@/features/post/schema";
import { publishVacancyAs, publishWorkerAs } from "@/features/post/publish-core";
import { MASTERS_ENABLED } from "@/features/masters/flags";
import { MASTERS_TAG, getMasterCategories, searchMasters } from "@/features/masters/queries";
import { getServiceCatalog } from "@/features/masters/service-search";
import { suggestServices } from "@/features/masters/suggest";
import { understandMasterQuery } from "@/features/masters/understand";
import { publishMasterAs, quickMasterSchema } from "@/features/masters/publish-core";
import { withUserClient } from "./user-client";
import { claimSitePost } from "@/features/post/bot-handoff";
import type { BotCtx } from "./cv-bot";
import {
  SALARY_PRESETS,
  capitalize,
  classifyAd,
  cleanAdText,
  cleanLine,
  detectIntent,
  experienceInText,
  orgInText,
  emptyFind,
  emptyMaster,
  emptyVacancy,
  emptyWorker,
  masterSteps,
  nextFindStep,
  nextMasterStep,
  nextVacancyStep,
  nextWorkerStep,
  parseName,
  parseSalaryRange,
  parseUzPhone,
  phoneInText,
  progressOf,
  salaryInText,
  vacancySteps,
  workerExperienceOf,
  workerSteps,
  WORKER_SALARY_PRESETS,
  type FindDraft,
  type Intent,
  type MasterDraft,
  type PostFlow,
  type PostStep,
  type VacancyDraft,
  type WorkerDraft,
  type WorkerExperience,
} from "./post-flow";

/**
 * Telegram bot orqali e'lon berish va xizmat qidirish (ega, 2026-12-24): /start → «Ishchi qidiryapman», «Ish qidiryapman»,
 * «Xizmatimni reklama qilmoqchiman», «Xizmat qidiryapman». Savollar bittadan, tugmalar bilan; javob berilgan savol xabari
 * «✅ javob» bo'lib qoladi (suhbat tarixi tushunarli), keyingi savol yangi xabarda.
 * Yozish — foydalanuvchining O'Z huquqi bilan (bot/user-client), saytdagi e'lon berish bilan aynan bir xil yo'l (publish-core):
 * moderatsiya, ish beruvchi darvozasi, kanalga yuborish — hammasi o'sha.
 */

type Session = {
  flow: PostFlow;
  profileId: string | null;
  data: {
    v?: VacancyDraft;
    m?: MasterDraft;
    w?: WorkerDraft;
    f?: FindDraft;
    /** joriy savol xabari va uning matni (javobdan keyin «✅ javob» bilan tahrirlanadi) */
    msg: number | null;
    q: string;
    /** joriy savoldagi variantlar (kasb id'lari yoki "slug|xizmat") — tugmada faqat tartib raqami */
    opts: string[];
    /** vakansiya qayta yuborilsa ikkinchi e'lon yaratilmasin (save_simple_vacancy client_ref) */
    ref: string;
    /** tekshirish sahifasidan o'zgartirish: shu maydon javob berilgach yana tekshirishga */
    edit?: boolean;
    page?: number;
    /** variantlar ko'rsatilgan gap («shu nom bilan» tanlansa — o'sha); «Tayyor e'lon» turi so'ralganda — e'lon matni */
    pending?: string;
    /** «Tayyor e'lonim bor»: keyingi xabar — e'lon matni */
    paste?: boolean;
  };
};

const b = (ctx: BotCtx, key: string, params?: Record<string, string | number>) => escapeHtml(ctx.t(`bot.post.${key}`, params));
const nm = (ctx: BotCtx, r: Parameters<typeof localizedName>[1]) => localizedName(ctx.locale, r);
const NAV_BACK = "p:back";
const WORKER_EXP: WorkerExperience[] = ["none", "lt1", "1_3", "3plus"];
const NAV_CANCEL = "p:x";

function rows(buttons: InlineButton[], perRow: number): InlineButton[][] {
  const out: InlineButton[][] = [];
  for (let i = 0; i < buttons.length; i += perRow) out.push(buttons.slice(i, i + perRow));
  return out;
}

// ---------------------------------------------------------------------------
// Bosh menyu (/start)
// ---------------------------------------------------------------------------

/** /start: to'rtta yo'l + ilova, kanal, til. Tugallanmagan e'lon bo'lsa — avval «Davom ettirasizmi?» */
export async function sendStartMenu(ctx: BotCtx, opts: { welcome?: boolean } = {}) {
  const s = await loadSession(ctx);
  if (s && s.flow !== "find") {
    await sendBotMessage(ctx.chatId, b(ctx, s.flow === "vacancy" ? "resume_vacancy" : s.flow === "worker" ? "resume_worker" : "resume_master"), {
      inline_keyboard: [[{ text: ctx.t("bot.post.resume_yes"), callback_data: "p:resume" }], [{ text: ctx.t("bot.post.resume_new"), callback_data: "p:fresh" }]],
    });
    return;
  }
  const channel = getServerEnv().SOCIAL_TELEGRAM_URL;
  const kb: InlineButton[][] = [
    [{ text: ctx.t("bot.post.go_hire"), callback_data: "p:go:hire" }],
    [{ text: ctx.t("bot.post.go_job"), callback_data: "p:go:job" }],
    ...(MASTERS_ENABLED
      ? [[{ text: ctx.t("bot.post.go_ad"), callback_data: "p:go:ad" }], [{ text: ctx.t("bot.post.go_find"), callback_data: "p:go:find" }]]
      : []),
    // ega (2026-12-24): «tayyor e'lonim bor» — matnni tashlaydi, bot o'zi o'qib, tekshirib joylaydi
    [{ text: ctx.t("bot.post.go_ready"), callback_data: "p:go:ready" }],
    [{ text: ctx.t("bot.menu.app"), web_app: { url: webAppUrl("/") } }],
    [
      ...(channel?.startsWith("https://") ? [{ text: ctx.t("bot.post.channel"), url: channel }] : []),
      { text: ctx.t("bot.menu.lang"), callback_data: "menu:lang" },
    ],
  ];
  const text = `${opts.welcome ? `${b(ctx, "welcome")}\n\n` : ""}${b(ctx, "menu_title")}`;
  await sendBotMessage(ctx.chatId, text, { inline_keyboard: kb });
}

/** «Ish qidiryapman»: rezyume (bot ichidagi CV) yoki mos ishlar */
async function sendJobMenu(ctx: BotCtx) {
  await sendBotMessage(ctx.chatId, b(ctx, "job_title"), {
    inline_keyboard: [
      [{ text: ctx.t("bot.post.job_cv"), callback_data: "p:go:worker" }],
      [{ text: ctx.t("bot.post.job_list"), callback_data: "menu:jobs" }],
      [{ text: ctx.t("bot.post.job_app"), web_app: { url: webAppUrl("/chat?start=jobs") } }],
      [{ text: ctx.t("bot.post.menu"), callback_data: "p:menu" }],
    ],
  });
}

// ---------------------------------------------------------------------------
// Sessiya (bot_sessions: flow vacancy | master | find; 0113)
// ---------------------------------------------------------------------------

async function loadSession(ctx: BotCtx): Promise<Session | null> {
  const { data } = await ctx.admin.from("bot_sessions").select("profile_id, flow, data").eq("telegram_user_id", ctx.from.id).maybeSingle();
  if (!data || (data.flow !== "vacancy" && data.flow !== "master" && data.flow !== "find" && data.flow !== "worker")) return null;
  const raw = (data.data ?? {}) as unknown as Partial<Session["data"]>;
  return {
    flow: data.flow,
    profileId: data.profile_id,
    data: { msg: raw.msg ?? null, q: raw.q ?? "", opts: raw.opts ?? [], ref: raw.ref ?? crypto.randomUUID(), v: raw.v, m: raw.m, f: raw.f, w: raw.w, edit: raw.edit, page: raw.page, pending: raw.pending, paste: raw.paste },
  };
}

async function saveSession(ctx: BotCtx, s: Session, step: PostStep | "paste") {
  const { error } = await ctx.admin.from("bot_sessions").upsert(
    { telegram_user_id: ctx.from.id, profile_id: s.profileId, flow: s.flow, step, data: s.data as unknown as NonNullable<Json>, updated_at: new Date().toISOString() },
    { onConflict: "telegram_user_id" },
  );
  if (error) throw new Error(`bot_sessions upsert: ${error.message}`);
}

async function clearSession(ctx: BotCtx) {
  await ctx.admin.from("bot_sessions").delete().eq("telegram_user_id", ctx.from.id);
}

/** profil (yo'q bo'lsa Telegram orqali yaratiladi) va ma'lum narsalar: raqam, ism */
async function known(ctx: BotCtx, profileId: string) {
  const [{ data: tg }, { data: pc }, { data: prof }] = await Promise.all([
    ctx.admin.from("telegram_accounts").select("phone").eq("telegram_user_id", ctx.from.id).maybeSingle(),
    ctx.admin.from("profile_contacts").select("phone").eq("profile_id", profileId).maybeSingle(),
    ctx.admin.from("profiles").select("first_name, last_name").eq("id", profileId).maybeSingle(),
  ]);
  const phone = [pc?.phone, tg?.phone].map((p) => (p ? parseUzPhone(p) : null)).find(Boolean) ?? null;
  const fromProfile = prof?.first_name?.trim() ? { first: prof.first_name.trim(), last: prof.last_name?.trim() ?? "" } : null;
  const fromTelegram = parseName([ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(" "));
  return { phone, name: fromProfile ?? null, telegramName: fromTelegram };
}

// ---------------------------------------------------------------------------
// Boshlash
// ---------------------------------------------------------------------------

async function regionsWithDistricts() {
  const [regions, districts] = await Promise.all([getRegions(), getDistricts()]);
  const has = new Set(districts.map((d) => d.region_id));
  return { regions, districts, hasDistricts: (id: string) => has.has(id) };
}

async function begin(ctx: BotCtx, flow: PostFlow, firstText?: string) {
  let profileId: string | null = null;
  if (flow !== "find") {
    try {
      profileId = await ensureTelegramProfile(ctx.admin, ctx.from, ctx.locale);
    } catch (e) {
      if (e instanceof AccountBlockedError) {
        await sendBotMessage(ctx.chatId, escapeHtml(ctx.t("common.errors.blocked")));
        return;
      }
      throw e;
    }
  }
  const s: Session = {
    flow,
    profileId,
    data: {
      msg: null,
      q: "",
      opts: [],
      ref: crypto.randomUUID(),
      v: flow === "vacancy" ? emptyVacancy() : undefined,
      m: flow === "master" ? emptyMaster() : undefined,
      f: flow === "find" ? emptyFind() : undefined,
      w: flow === "worker" ? emptyWorker() : undefined,
    },
  };
  if (profileId && (flow === "master" || flow === "worker")) {
    const k = await known(ctx, profileId);
    if (k.name) Object.assign(flow === "master" ? s.data.m! : s.data.w!, { firstName: k.name.first, lastName: k.name.last });
  }
  if (firstText) {
    // birinchi gap — birinchi savolning javobi (menyusiz yozilgan: «Chilonzorda sotuvchi kerak, 4 mln»)
    await answerText(ctx, s, "what", firstText);
    return;
  }
  await ask(ctx, s);
}

// ---------------------------------------------------------------------------
// Savol berish
// ---------------------------------------------------------------------------

function stepOf(s: Session, hasDistricts: (id: string) => boolean): PostStep {
  if (s.flow === "vacancy") return nextVacancyStep(s.data.v!, hasDistricts);
  if (s.flow === "master") return nextMasterStep(s.data.m!, hasDistricts);
  if (s.flow === "worker") return nextWorkerStep(s.data.w!, hasDistricts);
  return nextFindStep(s.data.f!);
}

function nav(ctx: BotCtx, kb: InlineButton[][], back = true): InlineKeyboard {
  return { inline_keyboard: [...kb, [...(back ? [{ text: ctx.t("bot.post.back"), callback_data: NAV_BACK }] : []), { text: ctx.t("bot.post.cancel"), callback_data: NAV_CANCEL }]] };
}

async function ask(ctx: BotCtx, s: Session) {
  const { regions, districts, hasDistricts } = await regionsWithDistricts();
  const step = stepOf(s, hasDistricts);
  if (step === "review") return review(ctx, s);
  if (step === "results") return results(ctx, s, 0);

  const progress =
    s.flow === "vacancy"
      ? progressOf(vacancySteps(s.data.v!, hasDistricts), step as never)
      : s.flow === "master"
        ? progressOf(masterSteps(s.data.m!, hasDistricts, true), step as never)
        : s.flow === "worker"
          ? progressOf(workerSteps(s.data.w!, hasDistricts, true), step as never)
          : progressOf(["what", "region"], step as never);
  const head = `<b>${progress.n}/${progress.total}</b> · `;
  let q = "";
  let hint = "";
  let kb: InlineKeyboard | ReplyKeyboard = nav(ctx, [], step !== "what");
  s.data.opts = [];

  const regionButtons = (withAny: boolean) => [
    ...rows(regions.map((r) => ({ text: nm(ctx, r), callback_data: `p:r:${r.slug}` })), 2),
    ...(withAny ? [[{ text: ctx.t("bot.post.anywhere"), callback_data: "p:r:any" }]] : []),
  ];
  const districtButtons = (regionId: string, allKey: string) => [
    [{ text: ctx.t(allKey), callback_data: "p:d:all" }],
    ...rows(districts.filter((d) => d.region_id === regionId).map((d) => ({ text: nm(ctx, d), callback_data: `p:d:${d.id}` })), 2),
  ];

  if (s.flow === "vacancy") {
    const d = s.data.v!;
    switch (step) {
      case "what":
        q = b(ctx, "v_what");
        hint = b(ctx, "v_what_hint");
        kb = { inline_keyboard: [[{ text: ctx.t("bot.post.see_workers"), web_app: { url: webAppUrl("/chat?start=workers") } }], [{ text: ctx.t("bot.post.cancel"), callback_data: NAV_CANCEL }]] };
        break;
      case "category": {
        const cats = await getCategories();
        q = b(ctx, "v_category", { what: escapeHtml(d.custom?.text ?? "") });
        kb = nav(ctx, rows(cats.map((c) => ({ text: nm(ctx, c), callback_data: `p:c:${c.id}` })), 2));
        break;
      }
      case "region":
        q = b(ctx, "v_region");
        kb = nav(ctx, regionButtons(false));
        break;
      case "district":
        q = b(ctx, "v_district");
        kb = nav(ctx, districtButtons(d.regionId!, "bot.post.whole_region"));
        break;
      case "salary":
        q = b(ctx, "v_salary");
        hint = b(ctx, "v_salary_hint");
        kb = nav(ctx, [
          ...rows(SALARY_PRESETS.map((p, i) => ({ text: p.to ? ctx.t("bot.post.salary_range", { from: p.from / 1e6, to: p.to / 1e6 }) : ctx.t("bot.post.salary_from", { from: p.from / 1e6 }), callback_data: `p:s:${i}` })), 3),
          [{ text: ctx.t("bot.post.negotiable"), callback_data: "p:s:neg" }],
        ]);
        break;
      case "about":
        q = b(ctx, "v_about");
        hint = b(ctx, "v_about_hint");
        kb = nav(ctx, [[{ text: ctx.t("bot.post.skip"), callback_data: "p:skip" }]]);
        break;
      case "who":
        q = b(ctx, "v_who");
        kb = nav(ctx, [[{ text: ctx.t("bot.post.who_person"), callback_data: "p:who:person" }], [{ text: ctx.t("bot.post.who_company"), callback_data: "p:who:company" }]]);
        break;
      case "org":
        q = b(ctx, d.employerType === "company" ? "v_org" : "v_person");
        hint = b(ctx, d.employerType === "company" ? "v_org_hint" : "name_hint");
        break;
      case "phone":
        ({ q, hint, kb } = await phoneQuestion(ctx, s));
        break;
    }
  } else if (s.flow === "master") {
    const d = s.data.m!;
    switch (step) {
      case "what":
        q = b(ctx, "m_what");
        hint = b(ctx, "m_what_hint");
        kb = { inline_keyboard: [[{ text: ctx.t("bot.post.cancel"), callback_data: NAV_CANCEL }]] };
        break;
      case "category": {
        const cats = await getMasterCategories();
        q = b(ctx, "m_category", { what: escapeHtml(d.service ?? "") });
        kb = nav(ctx, rows(cats.map((c) => ({ text: nm(ctx, c), callback_data: `p:mc:${c.slug}` })), 2));
        break;
      }
      case "region":
        q = b(ctx, "m_region");
        kb = nav(ctx, regionButtons(false));
        break;
      case "district":
        q = b(ctx, "m_district");
        kb = nav(ctx, districtButtons(d.regionId!, "bot.post.all_districts"));
        break;
      case "name": {
        q = b(ctx, "m_name");
        hint = b(ctx, "name_hint");
        const k = s.profileId ? await known(ctx, s.profileId) : null;
        const tgName = k?.telegramName;
        kb = nav(ctx, tgName ? [[{ text: `✅ ${[tgName.first, tgName.last].filter(Boolean).join(" ")}`, callback_data: "p:nm:tg" }]] : []);
        break;
      }
      case "phone":
        ({ q, hint, kb } = await phoneQuestion(ctx, s));
        break;
    }
  } else if (s.flow === "worker") {
    const d = s.data.w!;
    switch (step) {
      case "what":
        q = b(ctx, "w_what");
        hint = b(ctx, "w_what_hint");
        kb = { inline_keyboard: [[{ text: ctx.t("bot.post.cancel"), callback_data: NAV_CANCEL }]] };
        break;
      case "category": {
        const cats = await getCategories();
        q = b(ctx, "v_category", { what: escapeHtml(d.custom?.text ?? "") });
        kb = nav(ctx, rows(cats.map((c) => ({ text: nm(ctx, c), callback_data: `p:c:${c.id}` })), 2));
        break;
      }
      case "region":
        q = b(ctx, "w_region");
        kb = nav(ctx, regionButtons(false));
        break;
      case "district":
        q = b(ctx, "w_district");
        kb = nav(ctx, districtButtons(d.regionId!, "bot.post.whole_region"));
        break;
      case "experience":
        q = b(ctx, "w_experience");
        kb = nav(ctx, rows(WORKER_EXP.map((x) => ({ text: ctx.t(`bot.post.w_exp_${x}`), callback_data: `p:ex:${x}` })), 2));
        break;
      case "salary":
        q = b(ctx, "w_salary");
        hint = b(ctx, "w_salary_hint");
        kb = nav(ctx, [
          ...rows(WORKER_SALARY_PRESETS.map((v, i) => ({ text: ctx.t("bot.post.w_salary_amount", { amount: v / 1e6 }), callback_data: `p:ws:${i}` })), 3),
          [{ text: ctx.t("bot.post.negotiable"), callback_data: "p:ws:neg" }],
        ]);
        break;
      case "about":
        q = b(ctx, "w_about");
        hint = b(ctx, "w_about_hint");
        kb = nav(ctx, [[{ text: ctx.t("bot.post.skip"), callback_data: "p:skip" }]]);
        break;
      case "name": {
        q = b(ctx, "w_name");
        hint = b(ctx, "name_hint");
        const k = s.profileId ? await known(ctx, s.profileId) : null;
        const tgName = k?.telegramName;
        kb = nav(ctx, tgName ? [[{ text: `✅ ${[tgName.first, tgName.last].filter(Boolean).join(" ")}`, callback_data: "p:nm:tg" }]] : []);
        break;
      }
      case "phone":
        ({ q, hint, kb } = await phoneQuestion(ctx, s));
        break;
    }
  } else {
    switch (step) {
      case "what":
        q = b(ctx, "f_what");
        hint = b(ctx, "f_what_hint");
        kb = { inline_keyboard: [[{ text: ctx.t("bot.post.cancel"), callback_data: NAV_CANCEL }]] };
        break;
      case "region":
        q = b(ctx, "f_region");
        kb = nav(ctx, regionButtons(true));
        break;
    }
  }

  const html = `${head}${q}${hint ? `\n<i>${hint}</i>` : ""}`;
  s.data.q = `${head}${q}`;
  const id = await sendBotMessage(ctx.chatId, html, kb);
  s.data.msg = "inline_keyboard" in kb ? id : null;
  await saveSession(ctx, s, step);
}

/** telefon: ma'lum raqam — bitta tugma bilan tasdiqlanadi; yo'q bo'lsa — «📱 Raqamni yuborish» yoki yozib yuborish */
async function phoneQuestion(ctx: BotCtx, s: Session): Promise<{ q: string; hint: string; kb: InlineKeyboard | ReplyKeyboard }> {
  const k = s.profileId ? await known(ctx, s.profileId) : null;
  if (k?.phone) {
    return {
      q: b(ctx, "phone_known"),
      hint: b(ctx, "phone_other_hint"),
      kb: nav(ctx, [[{ text: `✅ ${formatUzPhone(k.phone)}`, callback_data: "p:ph:same" }]]),
    };
  }
  return {
    q: b(ctx, "phone_ask"),
    hint: b(ctx, "phone_type_hint"),
    // raqam tugmasi faqat pastki klaviaturada bo'ladi — «Orqaga» / «Bekor qilish» ham shu yerda (aks holda bu qadamdan chiqib bo'lmaydi)
    kb: {
      keyboard: [[{ text: ctx.t("bot.post.share_phone"), request_contact: true }], [{ text: ctx.t("bot.post.back") }, { text: ctx.t("bot.post.cancel") }]],
      resize_keyboard: true,
      one_time_keyboard: true,
    },
  };
}

function formatUzPhone(p: string): string {
  const m = /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(p);
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : p;
}

/** javob berilgan savol: tugmalar olinadi, ostida «✅ javob» */
async function answered(ctx: BotCtx, s: Session, answer: string) {
  if (s.data.msg) await editBotMessage(ctx.chatId, s.data.msg, `${s.data.q}\n✅ <b>${answer}</b>`, { inline_keyboard: [] });
  s.data.msg = null;
}

/** keyingi savol (o'zgartirishdan keyin — to'g'ri tekshirishga) */
async function proceed(ctx: BotCtx, s: Session) {
  await ask(ctx, s);
}

// ---------------------------------------------------------------------------
// Matnli javob
// ---------------------------------------------------------------------------

/** Matn keldi: faol e'lon oqimi bo'lsa — joriy savolning javobi; yo'q bo'lsa — niyatni tanib oqimni boshlaydi. true — ishlatildi. */
export async function handlePostText(ctx: BotCtx, text: string): Promise<boolean> {
  const s = await loadSession(ctx);
  if (s) {
    // pastki klaviaturadagi «Orqaga» / «Bekor qilish» (telefon qadami) — tugma bosilgandek
    const typed = text.trim();
    if (typed === ctx.t("bot.post.back")) {
      await sendBotMessage(ctx.chatId, "⬅️", removeKeyboard);
      await handlePostCallback(ctx, NAV_BACK, null);
      return true;
    }
    if (typed === ctx.t("bot.post.cancel")) {
      await handlePostCallback(ctx, NAV_CANCEL, null);
      return true;
    }
    if (s.data.paste) {
      await answerReady(ctx, s, text);
      return true;
    }
    const { hasDistricts } = await regionsWithDistricts();
    await answerText(ctx, s, stepOf(s, hasDistricts), text);
    return true;
  }
  const intent = detectIntent(normalizeText(text));
  if (!intent) return false;
  await startIntent(ctx, intent, text);
  return true;
}

async function startIntent(ctx: BotCtx, intent: Intent, firstText?: string) {
  if (intent === "job") return sendJobMenu(ctx);
  if ((intent === "ad" || intent === "find") && !MASTERS_ENABLED) return sendStartMenu(ctx);
  return begin(ctx, intent === "hire" ? "vacancy" : intent === "ad" ? "master" : "find", firstText);
}

/**
 * «O'zim haqimda e'lon» (ega, 2026-12-24: «ko'pchilik CV nimaligini bilmaydi… CV bor deb turmasin, xohlagancha e'lon bersin»):
 * /cv buyrug'i va eski «CV tuzish» tugmalari ham shu yangi e'longa olib keladi
 */
export async function startWorkerAd(ctx: BotCtx) {
  await clearSession(ctx);
  return begin(ctx, "worker");
}

/** rasm + izoh bo'lib tashlangan tayyor e'lon (izoh — e'lon matni); boshqa paytda rasm izohi e'tiborsiz */
export async function handlePostCaption(ctx: BotCtx, caption: string): Promise<boolean> {
  const s = await loadSession(ctx);
  if (!s?.data.paste) return false;
  await answerReady(ctx, s, caption);
  return true;
}

// ---------------------------------------------------------------------------
// «Tayyor e'lonim bor» (ega, 2026-12-24: «o'zini e'loni bo'lsa tashlaydi, tekshiriladi, joylanadi — o'zing tekshirib
// joylaydigan qil»): matn tashlanadi → bot turi, kasb, joy, maosh, raqam va tavsifni o'zi oladi → faqat yetishmagani
// so'raladi → tekshirish → joylash (moderatsiya — saytdagidek, publish-core)
// ---------------------------------------------------------------------------

async function beginReady(ctx: BotCtx) {
  let profileId: string;
  try {
    profileId = await ensureTelegramProfile(ctx.admin, ctx.from, ctx.locale);
  } catch (e) {
    if (e instanceof AccountBlockedError) {
      await sendBotMessage(ctx.chatId, escapeHtml(ctx.t("common.errors.blocked")));
      return;
    }
    throw e;
  }
  const s: Session = { flow: "vacancy", profileId, data: { msg: null, q: "", opts: [], ref: crypto.randomUUID(), v: emptyVacancy(), paste: true } };
  await askReady(ctx, s);
}

async function askReady(ctx: BotCtx, s: Session) {
  s.data.q = b(ctx, "r_ask");
  s.data.msg = await sendBotMessage(ctx.chatId, `${s.data.q}\n<i>${b(ctx, "r_ask_hint")}</i>`, {
    inline_keyboard: [[{ text: ctx.t("bot.post.cancel"), callback_data: NAV_CANCEL }]],
  });
  await saveSession(ctx, s, "paste");
}

async function answerReady(ctx: BotCtx, s: Session, raw: string) {
  const text = raw.replace(/\r/g, "").trim().slice(0, 4000);
  if (text.replace(/\s+/g, " ").length < 15) {
    await sendBotMessage(ctx.chatId, b(ctx, "r_short"));
    return;
  }
  const kind = classifyAd(normalizeText(text));
  if (!kind) {
    await answered(ctx, s, b(ctx, "r_got"));
    s.data.pending = text;
    s.data.q = b(ctx, "r_kind");
    s.data.msg = await sendBotMessage(
      ctx.chatId,
      s.data.q,
      nav(
        ctx,
        [
          [{ text: ctx.t("bot.post.r_kind_hire"), callback_data: "p:rk:hire" }],
          [{ text: ctx.t("bot.post.r_kind_job"), callback_data: "p:rk:job" }],
          ...(MASTERS_ENABLED ? [[{ text: ctx.t("bot.post.r_kind_ad"), callback_data: "p:rk:ad" }]] : []),
        ],
        false,
      ),
    );
    await saveSession(ctx, s, "paste");
    return;
  }
  if (kind === "ad" && !MASTERS_ENABLED) return fillReady(ctx, s, text, "hire");
  await answered(ctx, s, b(ctx, "r_got"));
  return fillReady(ctx, s, text, kind);
}

async function fillReady(ctx: BotCtx, s: Session, text: string, kind: "hire" | "ad" | "job") {
  if (s.data.pending && s.data.msg) await answered(ctx, s, escapeHtml(ctx.t(`bot.post.r_kind_${kind}`)));
  s.data.paste = false;
  s.data.pending = undefined;
  s.data.msg = null;
  const [dict, k] = await Promise.all([getSearchDictionary(), s.profileId ? known(ctx, s.profileId) : null]);
  const cleaned = cleanAdText(text);
  const place = await placeFrom(understandQuery(cleaned.slice(0, 600), dict), null);
  const phone = phoneInText(text);
  const name = k?.name ?? k?.telegramName ?? null;
  const fullName = name ? [name.first, name.last].filter(Boolean).join(" ") : null;
  const found: string[] = [];

  if (kind === "ad") {
    s.flow = "master";
    const m = (s.data.m = emptyMaster());
    s.data.v = undefined;
    if (name) Object.assign(m, { firstName: name.first, lastName: name.last });
    if (place?.regionId) Object.assign(m, { regionId: place.regionId, districtId: place.districtId, districtChosen: place.districtChosen });
    m.phone = phone;
    await sendFound(ctx, s, cleaned, place, phone, null);
    // xizmat turi: e'lonning boshidan (ro'yxatdagi xizmatlar taklif qilinadi); topilmasa — «Qanday xizmat?» so'raladi
    const query = cleanLine(cleaned, 200);
    const [cats, catalog] = await Promise.all([getMasterCategories(), getServiceCatalog()]);
    const entries = cats.map((c) => ({ slug: c.slug, name: nm(ctx, c), services: catalog.services.filter((x) => x.category_id === c.id).map((x) => nm(ctx, x)) }));
    if (query.length >= 2 && suggestServices(query, entries, 5).length) return answerText(ctx, s, "what", query);
    return ask(ctx, s);
  }

  if (kind === "job") {
    // ish izlovchining o'zi haqidagi e'loni — «O'zim haqimda e'lon» (ilovadagi ishchi e'loni), matndan to'ldirilgan
    s.flow = "worker";
    const w = (s.data.w = emptyWorker());
    s.data.v = undefined;
    if (name) Object.assign(w, { firstName: name.first, lastName: name.last });
    if (place?.regionId) Object.assign(w, { regionId: place.regionId, districtId: place.districtId, districtChosen: place.districtChosen });
    w.phone = phone;
    w.experience = workerExperienceOf(experienceInText(text));
    const sal = salaryInText(text);
    if (sal) Object.assign(w, { salaryChosen: true, salary: sal.negotiable ? null : (sal.from ?? sal.to) });
    w.about = cleaned.length >= 10 ? cleaned.slice(0, 1000) : "";
    const headW = cleaned.split("\n").slice(0, 4).join(" ").slice(0, 300);
    const pfW = await professionFrom(headW, []);
    if (pfW.one) {
      const last = pfW.one.trail.at(-1);
      Object.assign(w, { professionNodeId: pfW.one.id, title: last ? nm(ctx, last) : capitalize(headW) });
    }
    await sendFound(ctx, s, cleaned, place, phone, w.title);
    if (!pfW.one && pfW.options.length) return answerText(ctx, s, "what", headW);
    return ask(ctx, s);
  }

  s.flow = "vacancy";
  const d = (s.data.v = emptyVacancy());
  if (place?.regionId) Object.assign(d, { regionId: place.regionId, districtId: place.districtId, districtChosen: place.districtChosen });
  const sal = salaryInText(text);
  if (sal) Object.assign(d, sal.negotiable ? { negotiable: true, salaryFrom: null, salaryTo: null } : { negotiable: false, salaryFrom: sal.from, salaryTo: sal.to });
  d.phone = phone;
  d.description = cleaned.length >= 10 ? cleaned : "";
  const exp = experienceInText(text);
  if (exp !== null) d.experienceMonths = exp;
  // kim e'lon berdi: e'londa tashkilot nomi bo'lsa («Baraka» do'koni, … MChJ) — kompaniya, aks holda shaxs (ismi profil yoki
  // Telegram'dan); tekshirish sahifasida «O'zgartirish» bilan tuzatiladi
  const org = orgInText(text);
  if (org) Object.assign(d, { employerType: "company", orgName: org });
  else if (fullName) Object.assign(d, { employerType: "person", orgName: fullName });
  // kasb: e'lonning boshidan (sarlavha va birinchi qatorlar)
  const head = cleaned.split("\n").slice(0, 4).join(" ").slice(0, 300);
  const pf = await professionFrom(head, []);
  if (pf.one) {
    const last = pf.one.trail.at(-1);
    d.professionNodeId = pf.one.id;
    d.title = last ? nm(ctx, last) : capitalize(head);
    found.push(d.title);
  }
  await sendFound(ctx, s, cleaned, place, phone, found[0] ?? null);
  if (!pf.one && pf.options.length) return answerText(ctx, s, "what", head);
  return ask(ctx, s);
}

/** «E'londan oldim»: topilgan narsalar ro'yxati — odam nimani tushunganini ko'radi, qolgani so'raladi */
async function sendFound(ctx: BotCtx, s: Session, cleaned: string, place: Awaited<ReturnType<typeof placeFrom>>, phone: string | null, title: string | null) {
  const lines: string[] = [];
  if (title) lines.push(`💼 <b>${escapeHtml(title)}</b>`);
  if (place?.regionId) {
    const [regions, districts] = await Promise.all([getRegions(), getDistricts()]);
    const district = place.districtId ? districts.find((x) => x.id === place.districtId) : null;
    const region = regions.find((r) => r.id === place.regionId);
    const where = district ? nm(ctx, district) : region ? nm(ctx, region) : null;
    if (where) lines.push(`📍 ${escapeHtml(where)}`);
  }
  if (s.flow === "vacancy" && s.data.v?.negotiable !== null && s.data.v) lines.push(`💰 ${escapeHtml(salaryText(ctx, s.data.v))}`);
  if (s.flow === "worker" && s.data.w?.salaryChosen) lines.push(`💰 ${escapeHtml(workerSalaryText(ctx, s.data.w))}`);
  if (s.flow === "worker" && s.data.w?.experience) lines.push(`🎓 ${escapeHtml(ctx.t(`bot.post.w_exp_${s.data.w.experience}`))}`);
  if (s.flow === "vacancy" && s.data.v?.experienceMonths) lines.push(`🎓 ${b(ctx, s.data.v.experienceMonths === 36 ? "exp_36" : "exp_12")}`);
  if (s.flow === "vacancy" && s.data.v?.employerType === "company" && s.data.v.orgName) lines.push(`🏢 ${escapeHtml(s.data.v.orgName)}`);
  if (phone) lines.push(`📞 ${formatUzPhone(phone)}`);
  if ((s.flow === "vacancy" || s.flow === "worker") && cleaned.length >= 10) lines.push(`📝 ${b(ctx, "r_found_about")}`);
  await sendBotMessage(ctx.chatId, lines.length ? `${b(ctx, "r_found")}\n${lines.join("\n")}` : b(ctx, "r_found_none"));
}

const HAS_MONEY = /\d\s*(mln|million|ming|so['ʻ’`]?m|млн|тыс|сум|m\b)/i;

async function answerText(ctx: BotCtx, s: Session, step: PostStep, raw: string) {
  const text = raw.trim();
  const reject = async (key: string) => {
    await sendBotMessage(ctx.chatId, b(ctx, key));
  };
  if (!text) return reject("use_buttons");

  if (s.flow === "vacancy") {
    const d = s.data.v!;
    switch (step) {
      case "what": {
        if (text.length < 2 || text.length > 300) return reject("v_what_invalid");
        // birinchi gapdagi joy va maosh ham olinadi (qayta so'ralmaydi)
        const dict = await getSearchDictionary();
        const place = await placeFrom(understandQuery(text, dict), null);
        if (place?.regionId && !d.regionId) Object.assign(d, { regionId: place.regionId, districtId: place.districtId, districtChosen: place.districtChosen });
        if (HAS_MONEY.test(text) && d.negotiable === null) {
          const sal = parseSalaryRange(text);
          if (sal) Object.assign(d, sal.negotiable ? { negotiable: true, salaryFrom: null, salaryTo: null } : { negotiable: false, salaryFrom: sal.from, salaryTo: sal.to });
        }
        const pf = await professionFrom(text, []);
        if (pf.one) {
          const last = pf.one.trail.at(-1);
          d.professionNodeId = pf.one.id;
          d.custom = null;
          d.title = last ? nm(ctx, last) : capitalize(text);
          await understood(ctx, s, d);
          return proceed(ctx, s);
        }
        if (pf.options.length) {
          // bir nechta kasb mos — o'zi tanlaydi (taxmin qilinmaydi)
          await answered(ctx, s, escapeHtml(cleanLine(text, 60)));
          s.data.opts = pf.options.map((o) => o.id);
          const kb = nav(ctx, [
            ...rows(pf.options.map((o, i) => ({ text: nm(ctx, o), callback_data: `p:pf:${i}` })), 2),
            ...(text.length <= 60 ? [[{ text: ctx.t("bot.post.own_name", { name: cleanLine(text, 40) }), callback_data: "p:pf:own" }]] : []),
          ]);
          s.data.q = b(ctx, "v_pick");
          s.data.msg = await sendBotMessage(ctx.chatId, s.data.q, kb);
          s.data.pending = cleanLine(text, 120);
          await saveSession(ctx, s, "what");
          return;
        }
        // ro'yxatda yo'q — yozgani kasb nomi, soha so'raladi
        if (text.length > 60) return reject("v_what_short");
        d.custom = { text: capitalize(text), categoryId: null };
        d.title = capitalize(text);
        await understood(ctx, s, d);
        return proceed(ctx, s);
      }
      case "salary": {
        const sal = parseSalaryRange(text);
        if (!sal) return reject("v_salary_invalid");
        Object.assign(d, sal.negotiable ? { negotiable: true, salaryFrom: null, salaryTo: null } : { negotiable: false, salaryFrom: sal.from, salaryTo: sal.to });
        await answered(ctx, s, escapeHtml(salaryText(ctx, d)));
        return proceed(ctx, s);
      }
      case "about": {
        const v = text.replace(/[ \t]+/g, " ").slice(0, 2000);
        if (v.length < 10) return reject("v_about_short");
        d.description = v;
        const exp = experienceInText(v);
        if (exp !== null) d.experienceMonths = exp;
        await answered(ctx, s, escapeHtml(v.length > 80 ? `${v.slice(0, 80)}…` : v));
        return proceed(ctx, s);
      }
      case "org": {
        if (d.employerType === "person") {
          const n = parseName(text);
          if (!n) return reject("name_invalid");
          d.orgName = [n.first, n.last].filter(Boolean).join(" ");
        } else {
          const v = cleanLine(text, 120);
          if (v.length < 2) return reject("v_org_invalid");
          d.orgName = v;
        }
        await answered(ctx, s, escapeHtml(d.orgName));
        return proceed(ctx, s);
      }
      case "phone":
        return phoneText(ctx, s, text);
      default:
        return reject("use_buttons");
    }
  }

  if (s.flow === "master") {
    const d = s.data.m!;
    switch (step) {
      case "what": {
        const query = cleanLine(text, 200);
        if (query.length < 2) return reject("m_what_invalid");
        const [cats, catalog] = await Promise.all([getMasterCategories(), getServiceCatalog()]);
        const entries = cats.map((c) => ({ slug: c.slug, name: nm(ctx, c), services: catalog.services.filter((x) => x.category_id === c.id).map((x) => nm(ctx, x)) }));
        const sugg = suggestServices(query, entries, 5);
        const short = query.length <= 40 && query.split(" ").filter((w) => w.length >= 2).length < 6;
        if (!sugg.length && short) {
          // ro'yxatda yo'q — yozgani xizmat nomi; turi kalit so'zdan (topilmasa — so'raladi)
          const guess = understandMasterQuery(query, cats.map((c) => c.slug)).category;
          d.service = capitalize(query).slice(0, 40);
          d.categoryId = guess ? (cats.find((c) => c.slug === guess)?.id ?? null) : null;
          await answered(ctx, s, escapeHtml(d.service));
          return proceed(ctx, s);
        }
        if (!sugg.length) return reject("m_what_short");
        await answered(ctx, s, escapeHtml(cleanLine(query, 60)));
        s.data.opts = sugg.map((x) => `${x.slug}|${x.service ?? ""}`);
        const label = (x: (typeof sugg)[number]) => x.service ?? entries.find((e) => e.slug === x.slug)?.name ?? x.slug;
        const kb = nav(ctx, [
          ...sugg.map((x, i) => [{ text: label(x), callback_data: `p:sv:${i}` }]),
          ...(short ? [[{ text: ctx.t("bot.post.own_name", { name: cleanLine(query, 40) }), callback_data: "p:sv:own" }]] : []),
        ]);
        s.data.pending = query;
        s.data.q = b(ctx, "m_pick");
        s.data.msg = await sendBotMessage(ctx.chatId, s.data.q, kb);
        await saveSession(ctx, s, "what");
        return;
      }
      case "name": {
        const n = parseName(text);
        if (!n) return reject("name_invalid");
        Object.assign(d, { firstName: n.first, lastName: n.last });
        await answered(ctx, s, escapeHtml([n.first, n.last].filter(Boolean).join(" ")));
        return proceed(ctx, s);
      }
      case "phone":
        return phoneText(ctx, s, text);
      default:
        return reject("use_buttons");
    }
  }

  // o'zim haqimda e'lon (ishchi e'loni)
  if (s.flow === "worker") {
    const d = s.data.w!;
    switch (step) {
      case "what": {
        if (text.length < 2 || text.length > 300) return reject("w_what_invalid");
        // birinchi gapdagi joy ham olinadi («Chilonzorda haydovchi bo'lib ishlamoqchiman»)
        const dict = await getSearchDictionary();
        const place = await placeFrom(understandQuery(text, dict), null);
        if (place?.regionId && !d.regionId) Object.assign(d, { regionId: place.regionId, districtId: place.districtId, districtChosen: place.districtChosen });
        const exp = workerExperienceOf(experienceInText(text));
        if (exp && !d.experience) d.experience = exp;
        const pf = await professionFrom(text, []);
        if (pf.one) {
          const last = pf.one.trail.at(-1);
          Object.assign(d, { professionNodeId: pf.one.id, custom: null, title: last ? nm(ctx, last) : capitalize(text) });
          await answered(ctx, s, escapeHtml(d.title!));
          return proceed(ctx, s);
        }
        if (pf.options.length) {
          await answered(ctx, s, escapeHtml(cleanLine(text, 60)));
          s.data.opts = pf.options.map((o) => o.id);
          const kb = nav(ctx, [
            ...rows(pf.options.map((o, i) => ({ text: nm(ctx, o), callback_data: `p:pf:${i}` })), 2),
            ...(text.length <= 60 ? [[{ text: ctx.t("bot.post.own_name", { name: cleanLine(text, 40) }), callback_data: "p:pf:own" }]] : []),
          ]);
          s.data.q = b(ctx, "v_pick");
          s.data.msg = await sendBotMessage(ctx.chatId, s.data.q, kb);
          s.data.pending = cleanLine(text, 120);
          await saveSession(ctx, s, "what");
          return;
        }
        if (text.length > 60) return reject("w_what_short");
        Object.assign(d, { custom: { text: capitalize(text), categoryId: null }, title: capitalize(text) });
        await answered(ctx, s, escapeHtml(d.title!));
        return proceed(ctx, s);
      }
      case "salary": {
        const sal = parseSalaryRange(text);
        if (!sal) return reject("v_salary_invalid");
        Object.assign(d, { salaryChosen: true, salary: sal.negotiable ? null : (sal.from ?? sal.to) });
        await answered(ctx, s, escapeHtml(workerSalaryText(ctx, d)));
        return proceed(ctx, s);
      }
      case "about": {
        const v = text.replace(/[ \t]+/g, " ").slice(0, 1000);
        if (v.length < 10) return reject("v_about_short");
        d.about = v;
        const exp = workerExperienceOf(experienceInText(v));
        if (exp && !d.experience) d.experience = exp;
        await answered(ctx, s, escapeHtml(v.length > 80 ? `${v.slice(0, 80)}…` : v));
        return proceed(ctx, s);
      }
      case "name": {
        const n = parseName(text);
        if (!n) return reject("name_invalid");
        Object.assign(d, { firstName: n.first, lastName: n.last });
        await answered(ctx, s, escapeHtml([n.first, n.last].filter(Boolean).join(" ")));
        return proceed(ctx, s);
      }
      case "phone":
        return phoneText(ctx, s, text);
      default:
        return reject("use_buttons");
    }
  }

  // xizmat qidirish
  const f = s.data.f!;
  if (step === "what") {
    const query = cleanLine(text, 200);
    if (query.length < 2) return reject("f_what_invalid");
    const cats = await getMasterCategories();
    f.query = query;
    f.categorySlug = understandMasterQuery(query, cats.map((c) => c.slug)).category;
    // birinchi gapda joy aytilgan bo'lsa — qayta so'ralmaydi
    const dict = await getSearchDictionary();
    const place = await placeFrom(understandQuery(query, dict), null);
    if (place?.regionId) {
      const region = (await getRegions()).find((r) => r.id === place.regionId);
      if (region) Object.assign(f, { regionSlug: region.slug, regionChosen: true });
    }
    await answered(ctx, s, escapeHtml(query));
    return proceed(ctx, s);
  }
  return reject("use_buttons");
}

async function phoneText(ctx: BotCtx, s: Session, text: string) {
  const phone = parseUzPhone(text);
  if (!phone) {
    await sendBotMessage(ctx.chatId, b(ctx, "phone_invalid"));
    return;
  }
  // savol xabarida inline tugmalar bo'lmasa (msg yo'q) — pastda «📱 Raqamni yuborish» klaviaturasi turgan edi
  return setPhone(ctx, s, phone, { replyKeyboard: !s.data.msg });
}

async function setPhone(ctx: BotCtx, s: Session, phone: string, opts: { replyKeyboard: boolean }) {
  if (s.flow === "vacancy") s.data.v!.phone = phone;
  else if (s.flow === "master") s.data.m!.phone = phone;
  else if (s.flow === "worker") s.data.w!.phone = phone;
  await answered(ctx, s, escapeHtml(formatUzPhone(phone)));
  // «📱 Raqamni yuborish» tugmasi (pastdagi klaviatura) ko'rsatilgan bo'lsa — olinadi
  if (opts.replyKeyboard) await sendBotMessage(ctx.chatId, b(ctx, "phone_ok"), removeKeyboard);
  return proceed(ctx, s);
}

/** Kontakt yuborildi (webhook raqamni hisobga yozgandan keyin): e'lon telefon savolida bo'lsa — o'sha raqam bilan davom */
export async function continuePostAfterContact(ctx: BotCtx, phone: string): Promise<boolean> {
  const s = await loadSession(ctx);
  if (!s || s.flow === "find") return false;
  const { hasDistricts } = await regionsWithDistricts();
  if (stepOf(s, hasDistricts) !== "phone") return false;
  const uz = parseUzPhone(phone);
  if (!uz) {
    await sendBotMessage(ctx.chatId, b(ctx, "phone_not_uz"));
    return true;
  }
  await setPhone(ctx, s, uz, { replyKeyboard: true });
  return true;
}

// ---------------------------------------------------------------------------
// Tugmalar
// ---------------------------------------------------------------------------

/** «p:…» tugmasi. Faqat joriy savol xabaridagi tugmalar ishlaydi (eski xabarlardagilar — e'tiborsiz). */
export async function handlePostCallback(ctx: BotCtx, data: string, messageId: number | null): Promise<void> {
  if (data === "p:menu") return sendStartMenu(ctx);
  const go = /^p:go:(hire|job|ad|find|ready|worker)$/.exec(data);
  if (go) {
    await clearSession(ctx);
    if (go[1] === "ready") return beginReady(ctx);
    if (go[1] === "worker") return begin(ctx, "worker");
    return startIntent(ctx, go[1] as Intent);
  }
  if (data === "p:fresh") {
    await clearSession(ctx);
    return sendStartMenu(ctx);
  }
  const s = await loadSession(ctx);
  if (!s) return sendStartMenu(ctx);
  if (data === "p:resume") {
    s.data.msg = null;
    if (s.data.paste) return askReady(ctx, s);
    return ask(ctx, s);
  }
  if (messageId && s.data.msg && messageId !== s.data.msg) return;
  // «Tayyor e'lon» turi tushunilmadi — o'zi tanladi
  const rk = /^p:rk:(hire|ad|job)$/.exec(data);
  if (rk && s.data.paste && s.data.pending) return fillReady(ctx, s, s.data.pending, rk[1] as "hire" | "ad" | "job");
  if (data === NAV_CANCEL) {
    await answered(ctx, s, b(ctx, "cancelled_short"));
    await clearSession(ctx);
    await sendBotMessage(ctx.chatId, b(ctx, "cancelled"), removeKeyboard);
    return sendStartMenu(ctx);
  }
  const { regions, districts, hasDistricts } = await regionsWithDistricts();
  const step = stepOf(s, hasDistricts);

  if (data === NAV_BACK) {
    // orqaga: oxirgi javob berilgan maydon tozalanadi va o'sha savol qayta beriladi
    undo(s, step, hasDistricts);
    await answered(ctx, s, "⬅️");
    return ask(ctx, s);
  }

  const [, kind, value = ""] = data.split(":");
  const d = s.data.v;
  const m = s.data.m;
  const f = s.data.f;
  const w = s.data.w;
  // kasb va joy savollari vakansiya va «o'zim haqimda e'lon»da bir xil
  const pd = d ?? w;

  switch (kind) {
    case "r": {
      if (step !== "region") return;
      if (value === "any" && f) {
        Object.assign(f, { regionSlug: null, regionChosen: true });
        await answered(ctx, s, b(ctx, "anywhere_short"));
        return proceed(ctx, s);
      }
      const r = regions.find((x) => x.slug === value);
      if (!r) return;
      if (pd) Object.assign(pd, { regionId: r.id, districtId: null, districtChosen: false });
      if (m) Object.assign(m, { regionId: r.id, districtId: null, districtChosen: false });
      if (f) Object.assign(f, { regionSlug: r.slug, regionChosen: true });
      await answered(ctx, s, escapeHtml(nm(ctx, r)));
      return proceed(ctx, s);
    }
    case "d": {
      if (step !== "district") return;
      const target = pd ?? m;
      if (!target?.regionId) return;
      if (value === "all") {
        Object.assign(target, { districtId: null, districtChosen: true });
        await answered(ctx, s, b(ctx, pd ? "whole_region_short" : "all_districts_short"));
        return proceed(ctx, s);
      }
      const dist = districts.find((x) => x.id === value && x.region_id === target.regionId);
      if (!dist) return;
      Object.assign(target, { districtId: dist.id, districtChosen: true });
      await answered(ctx, s, escapeHtml(nm(ctx, dist)));
      return proceed(ctx, s);
    }
    case "c": {
      if (step !== "category" || !pd?.custom) return;
      const cat = (await getCategories()).find((c) => c.id === value);
      if (!cat) return;
      pd.custom.categoryId = cat.id;
      await answered(ctx, s, escapeHtml(nm(ctx, cat)));
      return proceed(ctx, s);
    }
    case "pf": {
      if (step !== "what" || !pd) return;
      const pending = s.data.pending ?? "";
      if (value === "own") {
        if (pending.length < 2) return;
        pd.custom = { text: capitalize(pending), categoryId: null };
        pd.professionNodeId = null;
        pd.title = capitalize(pending);
        await answered(ctx, s, escapeHtml(pd.title));
        return proceed(ctx, s);
      }
      const id = s.data.opts[Number(value)];
      if (!id) return;
      const { picked } = await import("@/features/post/understand-listing");
      const one = await picked(id);
      if (!one) return;
      const last = one.trail.at(-1);
      pd.professionNodeId = one.id;
      pd.custom = null;
      pd.title = last ? nm(ctx, last) : capitalize(pending);
      await answered(ctx, s, escapeHtml(pd.title));
      return proceed(ctx, s);
    }
    case "s": {
      if (step !== "salary" || !d) return;
      if (value === "neg") Object.assign(d, { negotiable: true, salaryFrom: null, salaryTo: null });
      else {
        const p = SALARY_PRESETS[Number(value)];
        if (!p) return;
        Object.assign(d, { negotiable: false, salaryFrom: p.from, salaryTo: p.to });
      }
      await answered(ctx, s, escapeHtml(salaryText(ctx, d)));
      return proceed(ctx, s);
    }
    case "skip": {
      if (step !== "about" || !(d || w)) return;
      if (d) d.description = "";
      if (w) w.about = "";
      await answered(ctx, s, "—");
      return proceed(ctx, s);
    }
    case "ex": {
      if (step !== "experience" || !w || !WORKER_EXP.includes(value as WorkerExperience)) return;
      w.experience = value as WorkerExperience;
      await answered(ctx, s, escapeHtml(ctx.t(`bot.post.w_exp_${value}`)));
      return proceed(ctx, s);
    }
    case "ws": {
      if (step !== "salary" || !w) return;
      if (value === "neg") Object.assign(w, { salaryChosen: true, salary: null });
      else {
        const v = WORKER_SALARY_PRESETS[Number(value)];
        if (!v) return;
        Object.assign(w, { salaryChosen: true, salary: v });
      }
      await answered(ctx, s, escapeHtml(workerSalaryText(ctx, w)));
      return proceed(ctx, s);
    }
    case "who": {
      if (step !== "who" || !d || (value !== "person" && value !== "company")) return;
      d.employerType = value;
      d.orgName = null;
      if (value === "person" && s.profileId) {
        // shaxs: ismi — profildan yoki Telegram'dan (bo'lmasa keyingi savolda so'raladi)
        const k = await known(ctx, s.profileId);
        const n = k.name ?? k.telegramName;
        if (n) d.orgName = [n.first, n.last].filter(Boolean).join(" ").slice(0, 120);
      }
      await answered(ctx, s, b(ctx, value === "person" ? "who_person_short" : "who_company_short"));
      return proceed(ctx, s);
    }
    case "ph": {
      if (step !== "phone" || value !== "same" || !s.profileId) return;
      const k = await known(ctx, s.profileId);
      if (!k.phone) return ask(ctx, s);
      return setPhone(ctx, s, k.phone, { replyKeyboard: false });
    }
    case "mc": {
      if (step !== "category" || !m) return;
      const cat = (await getMasterCategories()).find((c) => c.slug === value);
      if (!cat) return;
      m.categoryId = cat.id;
      await answered(ctx, s, escapeHtml(nm(ctx, cat)));
      return proceed(ctx, s);
    }
    case "sv": {
      if (step !== "what" || !m) return;
      const cats = await getMasterCategories();
      const pending = s.data.pending ?? "";
      if (value === "own") {
        if (pending.length < 2) return;
        const guess = understandMasterQuery(pending, cats.map((c) => c.slug)).category;
        m.service = capitalize(pending).slice(0, 40);
        m.categoryId = guess ? (cats.find((c) => c.slug === guess)?.id ?? null) : null;
      } else {
        const opt = s.data.opts[Number(value)];
        if (!opt) return;
        const [slug, service] = opt.split("|");
        const cat = cats.find((c) => c.slug === slug);
        if (!cat) return;
        m.categoryId = cat.id;
        m.service = (service || nm(ctx, cat)).slice(0, 40);
      }
      await answered(ctx, s, escapeHtml(m.service));
      return proceed(ctx, s);
    }
    case "nm": {
      const who = m ?? w;
      if (step !== "name" || !who || !s.profileId) return;
      const n = (await known(ctx, s.profileId)).telegramName;
      if (!n) return;
      Object.assign(who, { firstName: n.first, lastName: n.last });
      await answered(ctx, s, escapeHtml([n.first, n.last].filter(Boolean).join(" ")));
      return proceed(ctx, s);
    }
    case "ok":
      return publish(ctx, s);
    case "edit":
      return editMenu(ctx, s);
    case "e":
      return editField(ctx, s, value);
    case "more":
      return results(ctx, s, Number(value) || 0);
  }
}

/** «⬅️ Orqaga»: joriy savoldan oldingi javob tozalanadi */
function undo(s: Session, step: PostStep, hasDistricts: (id: string) => boolean) {
  if (s.flow === "vacancy") {
    const d = s.data.v!;
    const order: PostStep[] = vacancySteps(d, hasDistricts);
    const prev = order[order.indexOf(step) - 1] ?? "what";
    clearVacancy(d, prev);
  } else if (s.flow === "master") {
    const d = s.data.m!;
    const order: PostStep[] = masterSteps(d, hasDistricts, true);
    const prev = order[order.indexOf(step) - 1] ?? "what";
    clearMaster(d, prev);
  } else if (s.flow === "worker") {
    const d = s.data.w!;
    const order: PostStep[] = workerSteps(d, hasDistricts, true);
    const prev = order[order.indexOf(step) - 1] ?? "what";
    clearWorker(d, prev);
  } else {
    s.data.f = emptyFind();
  }
}

function clearVacancy(d: VacancyDraft, step: PostStep) {
  if (step === "what" || step === "category") Object.assign(d, { professionNodeId: null, custom: null, title: null });
  if (step === "region" || step === "district") Object.assign(d, step === "region" ? { regionId: null, districtId: null, districtChosen: false } : { districtId: null, districtChosen: false });
  if (step === "salary") Object.assign(d, { negotiable: null, salaryFrom: null, salaryTo: null });
  if (step === "about") d.description = null;
  if (step === "who") Object.assign(d, { employerType: null, orgName: null });
  if (step === "org") d.orgName = null;
  if (step === "phone") d.phone = null;
}

function clearWorker(d: WorkerDraft, step: PostStep) {
  if (step === "what" || step === "category") Object.assign(d, { professionNodeId: null, custom: null, title: null });
  if (step === "region") Object.assign(d, { regionId: null, districtId: null, districtChosen: false });
  if (step === "district") Object.assign(d, { districtId: null, districtChosen: false });
  if (step === "experience") d.experience = null;
  if (step === "salary") Object.assign(d, { salaryChosen: false, salary: null });
  if (step === "about") d.about = null;
  if (step === "name") Object.assign(d, { firstName: null, lastName: null });
  if (step === "phone") d.phone = null;
}

function workerSalaryText(ctx: BotCtx, d: WorkerDraft): string {
  return d.salary ? formatMoneyShort(d.salary, ctx.locale) : ctx.t("bot.post.negotiable");
}

function clearMaster(d: MasterDraft, step: PostStep) {
  if (step === "what" || step === "category") Object.assign(d, { service: null, categoryId: null });
  if (step === "region") Object.assign(d, { regionId: null, districtId: null, districtChosen: false });
  if (step === "district") Object.assign(d, { districtId: null, districtChosen: false });
  if (step === "name") Object.assign(d, { firstName: null, lastName: null });
  if (step === "phone") d.phone = null;
}

/**
 * Birinchi javobdan tushunilgani (kasb · joy · maosh) — odam bot nimani tushunganini ko'rsin, qayta so'ralmagani ajablanmasin.
 * Savol xabari bo'lsa — uning ostida «✅ …», /start menyusidan to'g'ridan-to'g'ri yozgan bo'lsa — alohida qisqa xabar.
 */
async function understood(ctx: BotCtx, s: Session, d: VacancyDraft) {
  const parts = [d.title ?? ""];
  if (d.regionId) {
    const [regions, districts] = await Promise.all([getRegions(), getDistricts()]);
    const district = d.districtId ? districts.find((x) => x.id === d.districtId) : null;
    const region = regions.find((r) => r.id === d.regionId);
    const place = district ? nm(ctx, district) : region ? nm(ctx, region) : null;
    if (place) parts.push(place);
  }
  if (d.negotiable !== null) parts.push(salaryText(ctx, d));
  const summary = escapeHtml(parts.filter(Boolean).join(" · "));
  if (s.data.msg) return answered(ctx, s, summary);
  await sendBotMessage(ctx.chatId, `✅ <b>${summary}</b>`);
}

function salaryText(ctx: BotCtx, d: VacancyDraft): string {
  if (d.negotiable || (d.salaryFrom === null && d.salaryTo === null)) return ctx.t("bot.post.negotiable");
  const f = d.salaryFrom !== null ? formatMoneyShort(d.salaryFrom, ctx.locale) : null;
  const t = d.salaryTo !== null ? formatMoneyShort(d.salaryTo, ctx.locale) : null;
  return f && t ? `${f} – ${t}` : f ? ctx.t("bot.post.from_amount", { amount: f }) : ctx.t("bot.post.to_amount", { amount: t ?? "" });
}

// ---------------------------------------------------------------------------
// Tekshirish va joylash
// ---------------------------------------------------------------------------

async function review(ctx: BotCtx, s: Session) {
  const [regions, districts] = await Promise.all([getRegions(), getDistricts()]);
  const place = (regionId: string | null, districtId: string | null, allKey: string) => {
    const r = regions.find((x) => x.id === regionId);
    const dist = districts.find((x) => x.id === districtId);
    return [r ? nm(ctx, r) : null, dist ? nm(ctx, dist) : ctx.t(allKey)].filter(Boolean).join(", ");
  };
  let body = "";
  if (s.flow === "vacancy") {
    const d = s.data.v!;
    const desc = d.description ? d.description : ctx.t("bot.post.about_auto");
    body = [
      `💼 <b>${escapeHtml(d.title ?? "")}</b>`,
      `📍 ${escapeHtml(place(d.regionId, d.districtId, "bot.post.whole_region_short"))}`,
      `💰 ${escapeHtml(salaryText(ctx, d))}`,
      ...(d.experienceMonths ? [`🎓 ${b(ctx, d.experienceMonths === 36 ? "exp_36" : "exp_12")}`] : []),
      `${d.employerType === "company" ? "🏢" : "👤"} ${escapeHtml(d.orgName ?? "")}`,
      `📞 ${escapeHtml(formatUzPhone(d.phone ?? ""))}`,
      `📝 ${escapeHtml(desc.length > 300 ? `${desc.slice(0, 300)}…` : desc)}`,
    ].join("\n");
  } else if (s.flow === "worker") {
    const d = s.data.w!;
    const about = d.about ? d.about : ctx.t("bot.post.about_auto");
    body = [
      `💼 <b>${escapeHtml(d.title ?? "")}</b>`,
      `📍 ${escapeHtml(place(d.regionId, d.districtId, "bot.post.whole_region_short"))}`,
      `🎓 ${escapeHtml(ctx.t(`bot.post.w_exp_${d.experience ?? "none"}`))}`,
      `💰 ${escapeHtml(workerSalaryText(ctx, d))}`,
      `👤 ${escapeHtml([d.firstName, d.lastName].filter(Boolean).join(" "))}`,
      `📞 ${escapeHtml(formatUzPhone(d.phone ?? ""))}`,
      `📝 ${escapeHtml(about.length > 300 ? `${about.slice(0, 300)}…` : about)}`,
    ].join("\n");
  } else {
    const d = s.data.m!;
    const cat = (await getMasterCategories()).find((c) => c.id === d.categoryId);
    body = [
      `🛠 <b>${escapeHtml(d.service ?? "")}</b>${cat ? ` · ${escapeHtml(nm(ctx, cat))}` : ""}`,
      `📍 ${escapeHtml(place(d.regionId, d.districtId, "bot.post.all_districts_short"))}`,
      `👤 ${escapeHtml([d.firstName, d.lastName].filter(Boolean).join(" "))}`,
      `📞 ${escapeHtml(formatUzPhone(d.phone ?? ""))}`,
    ].join("\n");
  }
  const text = `${b(ctx, "review_title")}\n\n${body}\n\n<i>${b(ctx, s.flow === "vacancy" ? "review_note_vacancy" : s.flow === "worker" ? "review_note_worker" : "review_note_master")}</i>`;
  s.data.q = text;
  s.data.msg = await sendBotMessage(ctx.chatId, text, {
    inline_keyboard: [
      [{ text: ctx.t("bot.post.publish"), callback_data: "p:ok" }],
      [
        { text: ctx.t("bot.post.edit"), callback_data: "p:edit" },
        { text: ctx.t("bot.post.cancel"), callback_data: NAV_CANCEL },
      ],
    ],
  });
  await saveSession(ctx, s, "review");
}

async function editMenu(ctx: BotCtx, s: Session) {
  const fields =
    s.flow === "vacancy"
      ? [["what", "f_profession"], ["region", "f_place"], ["salary", "f_salary"], ["about", "f_about"], ["who", "f_who"], ["phone", "f_phone"]]
      : s.flow === "worker"
        ? [["what", "f_profession"], ["region", "f_place"], ["experience", "f_experience"], ["salary", "f_salary"], ["about", "f_about"], ["name", "f_name"], ["phone", "f_phone"]]
        : [["what", "f_service"], ["region", "f_place"], ["name", "f_name"], ["phone", "f_phone"]];
  if (s.data.msg) await editBotMessage(ctx.chatId, s.data.msg, `${s.data.q}\n\n${b(ctx, "edit_which")}`, {
    inline_keyboard: [...rows(fields.map(([k, label]) => ({ text: ctx.t(`bot.post.${label}`), callback_data: `p:e:${k}` })), 2), [{ text: ctx.t("bot.post.back"), callback_data: "p:e:none" }]],
  });
  await saveSession(ctx, s, "review");
}

async function editField(ctx: BotCtx, s: Session, field: string) {
  if (field !== "none") {
    if (s.flow === "vacancy") clearVacancy(s.data.v!, field as PostStep);
    else if (s.flow === "master") clearMaster(s.data.m!, field as PostStep);
    else if (s.flow === "worker") clearWorker(s.data.w!, field as PostStep);
  }
  if (s.data.msg) await editBotMessage(ctx.chatId, s.data.msg, s.data.q, { inline_keyboard: [] });
  s.data.msg = null;
  return ask(ctx, s);
}

const SITE = () => getServerEnv().APP_URL?.replace(/\/$/, "") ?? "https://ishtopdim.uz";
const shareUrl = (url: string, text: string) => `https://t.me/share/url?${new URLSearchParams({ url, text }).toString()}`;

async function publish(ctx: BotCtx, s: Session) {
  if (!s.profileId) return;
  // ko'rib chiqish xabari: joylanayotganda «⏳», tugagach (muvaffaqiyat yoki xato) — yana o'z matni (abadiy «⏳» qolmasin)
  const reviewMsg = s.data.msg;
  const reviewText = s.data.q;
  const settle = async () => {
    if (reviewMsg) await editBotMessage(ctx.chatId, reviewMsg, reviewText, { inline_keyboard: [] });
  };
  if (reviewMsg) await editBotMessage(ctx.chatId, reviewMsg, `${reviewText}\n\n⏳ ${b(ctx, "publishing")}`, { inline_keyboard: [] });
  s.data.msg = null;
  if (!(await allowRate(`publish:${s.profileId}`, 20, 3600))) {
    await settle();
    await sendBotMessage(ctx.chatId, b(ctx, "rate_limited"));
    return saveSession(ctx, s, "review");
  }
  const fail = async (code: string) => {
    console.error("[bot-post] publish", s.flow, code);
    await settle();
    await saveSession(ctx, s, "review");
    const path = s.flow === "vacancy" ? "/post/vacancy" : s.flow === "worker" ? "/post/worker?new=1" : "/ustalar/elon";
    await sendBotMessage(ctx.chatId, b(ctx, code === "prohibited" ? "publish_prohibited" : code === "blocked" ? "publish_blocked" : "publish_failed"), {
      inline_keyboard: [[{ text: ctx.t("bot.post.retry"), callback_data: "p:resume" }], [{ text: ctx.t("bot.post.open_app"), web_app: { url: webAppUrl(path) } }]],
    });
  };

  if (s.flow === "vacancy") {
    const d = s.data.v!;
    const region = (await getRegions()).find((r) => r.id === d.regionId);
    const auto = ctx.t("bot.post.auto_description", { title: d.title ?? "", place: region ? nm(ctx, region) : "", salary: salaryText(ctx, d) });
    const parsed = vacancyListingSchema.safeParse({
      vacancyId: null,
      clientRef: s.data.ref,
      professionNodeId: d.professionNodeId,
      customProfession: d.custom?.categoryId ? { text: d.custom.text, categoryId: d.custom.categoryId } : null,
      title: d.title ?? "",
      regionId: d.regionId,
      districtId: d.districtId,
      remote: false,
      employerType: d.employerType === "company" ? "company" : "person",
      orgName: d.orgName ?? "",
      phone: d.phone,
      description: d.description && d.description.length >= 10 ? d.description : auto,
      negotiable: !!d.negotiable,
      salaryFrom: d.negotiable ? null : d.salaryFrom,
      salaryTo: d.negotiable ? null : d.salaryTo,
      schedule: null,
      salaryType: "monthly",
      experienceMonths: d.experienceMonths ?? 0,
      showPhone: true,
    });
    if (!parsed.success) return fail("validation");
    let res;
    try {
      res = await withUserClient(ctx.admin, s.profileId, ctx.from.id, (db) => publishVacancyAs(db, s.profileId!, parsed.data, "telegram_bot"));
    } catch (e) {
      return fail(e instanceof AccountBlockedError ? "blocked" : e instanceof Error ? e.message.slice(0, 60) : "error");
    }
    if (!res.ok || !res.data) return fail(res.ok ? "error" : res.error);
    revalidateTag(PUBLIC_FEED_TAG, "max");
    await clearSession(ctx);
    await settle();
    await sendVacancyDone(ctx, res.data, d.title ?? "");
    return;
  }

  if (s.flow === "worker") {
    const d = s.data.w!;
    const region = (await getRegions()).find((r) => r.id === d.regionId);
    const auto = ctx.t("bot.post.w_auto_about", {
      title: d.title ?? "",
      exp: ctx.t(`bot.post.w_exp_${d.experience ?? "none"}`),
      place: region ? nm(ctx, region) : "",
    });
    const parsed = workerListingSchema.safeParse({
      professionNodeId: d.professionNodeId,
      customProfession: d.custom?.categoryId ? { text: d.custom.text, categoryId: d.custom.categoryId } : null,
      regionId: d.regionId,
      districtId: d.districtId,
      remoteOk: false,
      firstName: d.firstName ?? "",
      lastName: d.lastName ?? "",
      about: d.about && d.about.length >= 10 ? d.about : auto,
      experience: d.experience,
      salary: d.salary,
      schedule: null,
      showPhone: true,
      listingPhone: d.phone,
      // ega: «xohlagancha e'lon bersin» — har safar yangi e'lon (shu kasb va hududda bo'lsa — o'sha yangilanadi, 0086)
      newListing: true,
    });
    if (!parsed.success) return fail("validation");
    let res;
    try {
      res = await withUserClient(ctx.admin, s.profileId, ctx.from.id, (db) => publishWorkerAs(db, s.profileId!, parsed.data, { source: "telegram_bot" }));
    } catch (e) {
      return fail(e instanceof AccountBlockedError ? "blocked" : e instanceof Error ? e.message.slice(0, 60) : "error");
    }
    if (!res.ok || !res.data) return fail(res.ok ? "error" : res.error);
    revalidateTag(PUBLIC_FEED_TAG, "max");
    await clearSession(ctx);
    await settle();
    await sendWorkerDone(ctx, res.data, d.title ?? "");
    return;
  }

  const d = s.data.m!;
  const parsed = quickMasterSchema.safeParse({
    categoryId: d.categoryId,
    services: [d.service ?? ""],
    firstName: d.firstName ?? "",
    lastName: d.lastName ?? "",
    regionId: d.regionId,
    districtId: d.districtId,
    phone: d.phone,
    photos: [],
  });
  if (!parsed.success) return fail("validation");
  let res;
  try {
    res = await withUserClient(ctx.admin, s.profileId, ctx.from.id, (db) =>
      publishMasterAs(db, s.profileId!, parsed.data, { t: ctx.t, name: (row) => localizedName(ctx.locale, row) }),
    );
  } catch (e) {
    return fail(e instanceof AccountBlockedError ? "blocked" : e instanceof Error ? e.message.slice(0, 60) : "error");
  }
  if (!res.ok || !res.data) return fail(res.ok ? "error" : res.error);
  revalidateTag(MASTERS_TAG, "max");
  revalidatePath("/ustalar", "layout");
  await clearSession(ctx);
  await settle();
  const { data: row } = await ctx.admin.from("master_listings").select("slug").eq("id", res.data.id).maybeSingle();
  const path = row?.slug ? `/ustalar/${row.slug}` : "/ustalar/kabinet";
  const live = res.data.status === "active";
  await sendBotMessage(ctx.chatId, b(ctx, live ? "done_master" : "done_review", { title: escapeHtml(d.service ?? "") }), {
    inline_keyboard: [
      [{ text: ctx.t("bot.post.view"), web_app: { url: webAppUrl(path) } }],
      ...(live && row?.slug ? [[{ text: ctx.t("bot.post.share"), url: shareUrl(`${SITE()}${path}`, ctx.t("bot.post.share_master", { title: d.service ?? "" })) }]] : []),
      [{ text: ctx.t("bot.post.menu"), callback_data: "p:menu" }],
    ],
  });
}

/** egasiga «✅ E'loningiz joylandi»ni kanal moduli ham yuboradi (autopost, dm:<tg>) — bot o'zi aytdi, ikkinchisi yo'q.
 * after() javobdan keyin ishlaydi, belgi undan oldin yoziladi */
async function markOwnerNotified(ctx: BotCtx, entity: "vacancy" | "worker", id: string) {
  await ctx.admin
    .from("channel_posts")
    .insert({ entity_type: entity, entity_id: id, chat_id: `dm:${ctx.from.id}`, status: "posted", attempts: 1, posted_at: new Date().toISOString() })
    .then(({ error }) => error && console.warn("[bot-post] owner dm mark", error.message));
}

/** kanal tugmasi (sozlangan bo'lsa) — «Telegram kanalimiz» */
function channelRow(ctx: BotCtx): InlineButton[][] {
  const href = getServerEnv().SOCIAL_TELEGRAM_URL;
  return href?.startsWith("https://") ? [[{ text: ctx.t("bot.post.channel"), url: href }]] : [];
}

async function sendVacancyDone(ctx: BotCtx, data: { vacancyId: string; slug: string; state: string }, title: string) {
  const url = `${SITE()}/jobs/${data.slug}`;
  const live = data.state === "active" || data.state === "listed";
  if (live) await markOwnerNotified(ctx, "vacancy", data.vacancyId);
  await sendBotMessage(ctx.chatId, b(ctx, live ? "done_vacancy" : data.state === "rejected" ? "done_rejected" : "done_review", { title: escapeHtml(title) }), {
    inline_keyboard: [
      [{ text: ctx.t("bot.post.view"), web_app: { url: webAppUrl(`/jobs/${data.slug}`) } }],
      ...(live ? [[{ text: ctx.t("bot.post.share"), url: shareUrl(url, ctx.t("vacancies.share.text", { title })) }]] : []),
      ...channelRow(ctx),
      [{ text: ctx.t("bot.post.menu"), callback_data: "p:menu" }],
    ],
  });
}

async function sendWorkerDone(ctx: BotCtx, data: { workerId: string; state: string }, title: string) {
  const live = data.state === "listed" || data.state === "active";
  const path = `/listing/${data.workerId}`;
  if (live) await markOwnerNotified(ctx, "worker", data.workerId);
  const pay = data.state === "payment_required";
  const key = live ? "done_worker" : pay ? "done_worker_pay" : data.state === "rejected" ? "done_rejected" : "done_review";
  await sendBotMessage(ctx.chatId, b(ctx, key, { title: escapeHtml(title) }), {
    inline_keyboard: [
      [{ text: ctx.t(pay ? "bot.post.open_app" : "bot.post.view"), web_app: { url: webAppUrl(pay ? "/cabinet/elonlar" : path) } }],
      ...(live ? [[{ text: ctx.t("bot.post.share"), url: shareUrl(`${SITE()}${path}`, ctx.t("common.share.text_worker", { title })) }]] : []),
      ...channelRow(ctx),
      [{ text: ctx.t("bot.post.w_more"), callback_data: "p:go:worker" }],
      [{ text: ctx.t("bot.post.menu"), callback_data: "p:menu" }],
    ],
  });
}

/**
 * Saytdan «Telegram bot orqali joylash» (`/start gp_<kalit>`, ega 2026-12-25): saytda to'ldirilgan e'lon shu Telegram hisobi
 * nomidan darhol joylanadi (Start bosilishi — tasdiq; saytda «Hammasi to'g'rimi?»dan o'tgan). Havola bir martalik, 1 kun.
 */
export async function publishSiteDraft(ctx: BotCtx, token: string): Promise<void> {
  const payload = await claimSitePost(ctx.admin, token);
  if (!payload) {
    await sendBotMessage(ctx.chatId, b(ctx, "site_expired"));
    await sendStartMenu(ctx);
    return;
  }
  const fail = async (code: string) => {
    console.error("[bot-post] site draft", payload.kind, code);
    await sendBotMessage(ctx.chatId, b(ctx, code === "prohibited" ? "publish_prohibited" : code === "blocked" ? "publish_blocked" : "publish_failed"), {
      inline_keyboard: [[{ text: ctx.t("bot.post.open_app"), web_app: { url: webAppUrl(payload.kind === "vacancy" ? "/post/vacancy" : "/post/worker?new=1") } }], [{ text: ctx.t("bot.post.menu"), callback_data: "p:menu" }]],
    });
  };
  let profileId: string;
  try {
    profileId = await ensureTelegramProfile(ctx.admin, ctx.from, ctx.locale);
  } catch (e) {
    return fail(e instanceof Error ? e.message.slice(0, 60) : "error");
  }
  if (!(await allowRate(`publish:${profileId}`, 20, 3600))) {
    await sendBotMessage(ctx.chatId, b(ctx, "rate_limited"));
    return;
  }
  await sendBotMessage(ctx.chatId, `⏳ ${b(ctx, "publishing")}`);
  try {
    if (payload.kind === "vacancy") {
      const res = await withUserClient(ctx.admin, profileId, ctx.from.id, (db) => publishVacancyAs(db, profileId, payload.input, "telegram_bot"));
      if (!res.ok || !res.data) return fail(res.ok ? "error" : res.error);
      revalidateTag(PUBLIC_FEED_TAG, "max");
      await sendVacancyDone(ctx, res.data, payload.input.title);
      return;
    }
    const res = await withUserClient(ctx.admin, profileId, ctx.from.id, (db) => publishWorkerAs(db, profileId, payload.input, { source: "telegram_bot" }));
    if (!res.ok || !res.data) return fail(res.ok ? "error" : res.error);
    revalidateTag(PUBLIC_FEED_TAG, "max");
    await sendWorkerDone(ctx, res.data, payload.input.headline ?? payload.input.customProfession?.text ?? "");
  } catch (e) {
    return fail(e instanceof AccountBlockedError ? "blocked" : e instanceof Error ? e.message.slice(0, 60) : "error");
  }
}

// ---------------------------------------------------------------------------
// Xizmat qidirish: natijalar
// ---------------------------------------------------------------------------

const FIND_PAGE = 5;

async function results(ctx: BotCtx, s: Session, offset: number) {
  const f = s.data.f!;
  const page = Math.floor(offset / FIND_PAGE) + 1;
  const res = await searchMasters({ category: f.categorySlug ?? undefined, q: f.categorySlug ? undefined : (f.query ?? undefined), region: f.regionSlug ?? undefined, limit: FIND_PAGE, page });
  const [regions, districts] = await Promise.all([getRegions(), getDistricts()]);
  const searchPath = `/ustalar/qidiruv?${new URLSearchParams({ ...(f.query ? { q: f.query } : {}), ...(f.categorySlug ? { k: f.categorySlug } : {}), ...(f.regionSlug ? { region: f.regionSlug } : {}) }).toString()}`;
  if (!res || !res.items.length) {
    await clearSession(ctx);
    await sendBotMessage(ctx.chatId, b(ctx, res ? "f_none" : "f_error"), {
      inline_keyboard: [[{ text: ctx.t("bot.post.f_open"), web_app: { url: webAppUrl(searchPath) } }], [{ text: ctx.t("bot.post.menu"), callback_data: "p:menu" }]],
    });
    return;
  }
  const lines = res.items.map((it, i) => {
    const r = regions.find((x) => x.id === it.region_id);
    const dist = districts.find((x) => x.id === it.district_id);
    const where = [dist ? nm(ctx, dist) : null, r ? nm(ctx, r) : null].filter(Boolean).join(", ");
    const price = it.price_negotiable || (!it.price_from && !it.price_to) ? ctx.t("bot.post.negotiable") : ctx.t("bot.post.from_amount", { amount: formatMoneyShort(it.price_from || it.price_to, ctx.locale) });
    const rating = it.rating_count ? ` · ⭐ ${Number(it.rating_avg).toFixed(1)}` : "";
    return `<b>${offset + i + 1}. ${escapeHtml(it.title)}</b>\n👤 ${escapeHtml(it.display_name)}${rating}\n📍 ${escapeHtml(where)} · 💰 ${escapeHtml(price)}`;
  });
  const more = offset + res.items.length < res.total;
  await sendBotMessage(ctx.chatId, `${b(ctx, "f_found", { count: res.total })}\n\n${lines.join("\n\n")}`, {
    inline_keyboard: [
      ...rows(res.items.map((it, i) => ({ text: ctx.t("bot.post.f_view", { n: offset + i + 1 }), web_app: { url: webAppUrl(`/ustalar/${it.slug}`) } })), 3),
      ...(more ? [[{ text: ctx.t("bot.post.f_more"), callback_data: `p:more:${offset + FIND_PAGE}` }]] : []),
      [{ text: ctx.t("bot.post.f_open"), web_app: { url: webAppUrl(searchPath) } }],
      [{ text: ctx.t("bot.post.menu"), callback_data: "p:menu" }],
    ],
  });
  // «Yana» bosilishi uchun sessiya qoladi (keyingi /start yoki yangi tanlov uni almashtiradi)
  s.data.msg = null;
  await saveSession(ctx, s, "results");
}

export async function hasPostSession(ctx: BotCtx): Promise<boolean> {
  return !!(await loadSession(ctx));
}
