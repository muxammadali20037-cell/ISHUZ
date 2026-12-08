import "server-only";

import { getServerEnv, testOnlyOverride } from "@/lib/env";
import { escapeHtml, miniAppBaseUrl, type ReplyMarkup } from "@/lib/telegram/bot";
import { localizedName, makeT, makeTEnum } from "@/lib/i18n/translate";
import { formatSalaryWithPeriod } from "@/lib/format/core";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { Json, Tables, TablesUpdate } from "@/types/database.types";
import { MATCH_ALERT_KINDS, MATCH_NOTIFICATION_TYPES, isMatchNotification } from "@/features/matching/off";
import { renderNotification } from "./render";
import { jobSlugFromLink, vacancyStillOpen } from "./eligibility";
import { isTelegramBlockedError, resolveTelegramLocale } from "./telegram";
import { employerMatchHtml, workerMatchHtml, type MatchReasonLite, type VacancyMatchItem, type WorkerMatchItem } from "./match-message";
import { stillLookingKeyboard } from "./still-looking";

type AdminClient = ReturnType<typeof createAdminClient>;
type Row = Tables<"notifications">;

export interface TelegramSendResult {
  ok: boolean;
  /** Telegram error_code (403 = bot bloklangan) yoki HTTP status; tarmoq xatosi → 0 */
  code: number;
  description?: string;
  transient: boolean;
  /** 429 bo'lsa — necha soniyadan keyin qayta urinish */
  retryAfter?: number;
}

/**
 * sendMessage — `@/lib/telegram/bot`.sendTelegramMessage bilan bir xil payload, lekin
 * error_code va retry_after qaytaradi (403 → yuborish to'xtatiladi, 429 → kutiladi).
 */
export async function sendTelegramHtml(chatId: number, html: string, keyboard?: ReplyMarkup): Promise<TelegramSendResult> {
  const { TELEGRAM_BOT_TOKEN } = getServerEnv();
  if (!TELEGRAM_BOT_TOKEN) return { ok: false, code: 0, description: "telegram_not_configured", transient: false };
  const base = (testOnlyOverride(process.env.TELEGRAM_API_BASE) ?? "https://api.telegram.org").replace(/\/$/, "");
  try {
    const res = await fetch(`${base}/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: html, parse_mode: "HTML", reply_markup: keyboard, disable_web_page_preview: true }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json().catch(() => null)) as { ok: boolean; error_code?: number; description?: string; parameters?: { retry_after?: number } } | null;
    if (data?.ok) return { ok: true, code: 200, transient: false };
    const code = data?.error_code ?? res.status;
    console.warn(`[telegram] sendMessage: ${data?.description ?? res.status}`);
    return { ok: false, code, description: data?.description, transient: code === 429 || code >= 500, retryAfter: data?.parameters?.retry_after };
  } catch (e) {
    console.warn("[telegram] sendMessage network", e instanceof Error ? e.message : e);
    return { ok: false, code: 0, transient: true };
  }
}

export interface DispatchCounts {
  scanned: number;
  sent: number;
  blocked: number;
  failed: number;
  skipped: number;
}

const MATCH_TYPES = new Set(["new_matching_vacancy", "new_matching_worker"]);
const MAX_ATTEMPTS = 6;
const attemptsOf = (rows: Row[]) => rows.reduce((max, r) => Math.max(max, r.tg_attempts ?? 0), 0);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function rec(p: Json): Record<string, unknown> {
  return p && typeof p === "object" && !Array.isArray(p) ? (p as Record<string, unknown>) : {};
}

function trackedUrl(token: string, all = false) {
  return `${miniAppBaseUrl()}/r/${token}${all ? "?all=1" : ""}`;
}

function keyboard(rows: { text: string; url: string }[][]): ReplyMarkup {
  return { inline_keyboard: rows.map((r) => r.map((b) => ({ text: b.text, web_app: { url: b.url } }))) };
}

/** Moslik xabarlari uchun ma'lumot (yuborish paytida qayta o'qiladi va tekshiriladi) */
async function loadMatchContext(admin: AdminClient, rows: Row[]) {
  const vacancyIds = new Set<string>();
  const workerIds = new Set<string>();
  const profiles = new Set<string>();
  for (const r of rows) {
    if (!MATCH_TYPES.has(r.type)) continue;
    profiles.add(r.profile_id);
    const p = rec(r.payload);
    if (typeof p.vacancy_id === "string") vacancyIds.add(p.vacancy_id);
    if (typeof p.worker_id === "string") workerIds.add(p.worker_id);
    for (const v of Array.isArray(p.vacancies) ? p.vacancies : []) if (typeof rec(v as Json).vacancy_id === "string") vacancyIds.add(rec(v as Json).vacancy_id as string);
    for (const w of Array.isArray(p.workers) ? p.workers : []) if (typeof rec(w as Json).worker_id === "string") workerIds.add(rec(w as Json).worker_id as string);
  }
  if (!profiles.size) return null;
  const [subs, vacs, workers] = await Promise.all([
    admin.from("match_subscriptions").select("profile_id, role, enabled, telegram_confirmed_at, vacancy_ids").in("profile_id", [...profiles]),
    vacancyIds.size
      ? admin
          .from("vacancies")
          .select("id, title, status, expires_at, salary_from, salary_to, salary_negotiable, salary_type, owner_profile_id, companies(name), regions!vacancies_region_id_fkey(name_uz, name_ru, name_en, name_oz), districts!vacancies_district_id_fkey(name_uz, name_ru, name_en, name_oz)")
          .in("id", [...vacancyIds])
      : Promise.resolve({ data: [] as never[] }),
    workerIds.size
      ? admin
          .from("worker_profiles")
          .select("id, is_public, status, headline, experience_level, profile_id, profiles!worker_profiles_profile_id_fkey(first_name, last_name), profession_nodes!worker_profiles_profession_node_id_fkey(name_uz, name_ru, name_en), regions!worker_profiles_region_id_fkey(name_uz, name_ru, name_en, name_oz), districts!worker_profiles_district_id_fkey(name_uz, name_ru, name_en, name_oz)")
          .in("id", [...workerIds])
      : Promise.resolve({ data: [] as never[] }),
  ]);
  const owners = new Set((vacs.data ?? []).map((v) => v.owner_profile_id).filter((x): x is string => !!x));
  const employers = owners.size
    ? (await admin.from("employer_profiles").select("profile_id, display_name").in("profile_id", [...owners])).data ?? []
    : [];
  const matchKeys = { w: [...workerIds], v: [...vacancyIds] };
  const matches =
    matchKeys.w.length || matchKeys.v.length
      ? (await admin.from("matches").select("worker_id, vacancy_id, score, reasons").or(`worker_id.in.(${matchKeys.w.join(",") || "00000000-0000-0000-0000-000000000000"}),vacancy_id.in.(${matchKeys.v.join(",") || "00000000-0000-0000-0000-000000000000"})`)).data ?? []
      : [];
  return {
    subs: subs.data ?? [],
    vacancies: new Map((vacs.data ?? []).map((v) => [v.id, v])),
    workers: new Map((workers.data ?? []).map((w) => [w.id, w])),
    employers: new Map(employers.map((e) => [e.profile_id, e.display_name])),
    matches: new Map(matches.map((m) => [`${m.worker_id}:${m.vacancy_id}`, m])),
  };
}

type Ctx = NonNullable<Awaited<ReturnType<typeof loadMatchContext>>>;

function reasonsOf(ctx: Ctx, workerId: string, vacancyId: string): { score: number | null; reasons: MatchReasonLite[] } {
  const m = ctx.matches.get(`${workerId}:${vacancyId}`);
  if (!m) return { score: null, reasons: [] };
  const reasons = Array.isArray(m.reasons) ? (m.reasons as unknown as MatchReasonLite[]) : [];
  return { score: m.score, reasons };
}

function subscriptionOk(ctx: Ctx, profileId: string, role: "worker" | "employer", vacancyId?: string) {
  const s = ctx.subs.find((x) => x.profile_id === profileId && x.role === role);
  if (!s || !s.enabled || !s.telegram_confirmed_at) return false;
  if (role === "employer" && vacancyId && s.vacancy_ids.length && !s.vacancy_ids.includes(vacancyId)) return false;
  return true;
}

/**
 * Outbox (notifications.tg_status) bo'yicha Telegram yuborish:
 *  - navbat ijara bilan olinadi (ikki parallel yuboruvchi bitta xabarni ikki marta yubormaydi);
 *  - yuborishdan oldin qayta tekshiriladi: Telegram bog'langanmi, foydalanuvchi bloklanmaganmi, obuna yoqilganmi,
 *    e'lon hali faol va muddati o'tmaganmi (moslik va AI PRO xabarlari);
 *  - bir foydalanuvchiga bir nechta moslik — bitta jamlangan xabar (eng moslari);
 *  - 403 (bot bloklangan) → cheksiz urinish yo'q; 429 → retry_after; 5xx/tarmoq → ortib boruvchi kutish, 6 urinishdan keyin "failed".
 */
/**
 * Moslik o'chirilgan (features/matching/off.ts): baza yaratgan "mos ish / mos nomzod" va AI xabarnomalari — o'qilgan va
 * "yuborilmaydi" deb belgilanadi (qo'ng'iroqchada qizil nuqta ham chiqmaydi). Xato yuborishni to'xtatmaydi.
 */
export async function suppressMatchNotifications(admin: AdminClient): Promise<void> {
  const patch = { read_at: new Date().toISOString(), tg_status: "skipped", tg_error: "matching_off" };
  try {
    await Promise.all([
      admin.from("notifications").update(patch).in("type", [...MATCH_NOTIFICATION_TYPES]).is("read_at", null),
      admin.from("notifications").update(patch).eq("type", "system").in("payload->>kind", [...MATCH_ALERT_KINDS]).is("read_at", null),
    ]);
  } catch (e) {
    console.error("[notifications] matching off", e instanceof Error ? e.message : e);
  }
}

export async function dispatchTelegramNotifications(admin: AdminClient, opts: { limit?: number; budgetMs?: number } = {}): Promise<DispatchCounts> {
  const started = Date.now();
  const budget = opts.budgetMs ?? 40_000;
  const counts: DispatchCounts = { scanned: 0, sent: 0, blocked: 0, failed: 0, skipped: 0 };
  await suppressMatchNotifications(admin);
  const { data, error } = await admin.rpc("telegram_outbox_claim", { p_limit: Math.min(Math.max(opts.limit ?? 200, 1), 500) });
  if (error) throw new Error(`outbox claim: ${error.message}`);
  const claimed = (data ?? []) as Row[];
  counts.scanned = claimed.length;
  // moslik o'chirilgan: shu orada navbatga tushganlari ham yuborilmaydi
  const off = claimed.filter(isMatchNotification);
  if (off.length) {
    counts.skipped += off.length;
    await admin.from("notifications").update({ tg_status: "skipped", tg_error: "matching_off", read_at: new Date().toISOString() }).in("id", off.map((r) => r.id));
  }
  const rows = claimed.filter((r) => !isMatchNotification(r));
  if (!rows.length) return counts;

  const profileIds = [...new Set(rows.map((r) => r.profile_id))];
  const [{ data: accounts }, { data: profs }] = await Promise.all([
    admin.from("telegram_accounts").select("profile_id, telegram_user_id, bot_started, language_code").in("profile_id", profileIds),
    admin.from("profiles").select("id, locale, is_blocked").in("id", profileIds),
  ]);
  const ctx = await loadMatchContext(admin, rows);
  // AI PRO xabarlari (havolasi /jobs/<slug>): e'lon yuborish paytida qayta o'qiladi — yopilgan yoki muddati o'tgani yuborilmaydi
  const aiSlugs = [...new Set(rows.filter((r) => rec(r.payload).kind === "ai_alert").map((r) => jobSlugFromLink(r.link)).filter((x): x is string => !!x))];
  const aiVacancies = new Map(
    aiSlugs.length ? ((await admin.from("vacancies").select("slug, status, expires_at, salary_type").in("slug", aiSlugs)).data ?? []).map((v) => [v.slug, v]) : [],
  );
  // obuna (0068 dan keyingi yozuvlarda alert_id bor): o'chirilgan yoki to'xtatilgan AI PRO obunasi bo'yicha xabar yuborilmaydi
  const aiAlertIds = [...new Set(rows.map((r) => rec(r.payload)).filter((p) => p.kind === "ai_alert" && typeof p.alert_id === "string").map((p) => p.alert_id as string))];
  const activeAlerts = new Set(
    aiAlertIds.length ? ((await admin.from("ai_job_alerts").select("id").in("id", aiAlertIds).eq("is_active", true)).data ?? []).map((a) => a.id) : [],
  );
  // «Hali ish qidiryapsizmi?» (0104): yuborish paytida ochiq ishchi e'loni qolgan egalar (yopgan bo'lsa — yuborilmaydi)
  const askProfiles = [...new Set(rows.filter((r) => rec(r.payload).kind === "still_looking").map((r) => r.profile_id))];
  const stillOpen = new Set(
    askProfiles.length
      ? ((await admin.from("worker_profiles").select("profile_id").in("profile_id", askProfiles).eq("is_public", true).neq("status", "not_looking")).data ?? []).map((w) => w.profile_id)
      : [],
  );
  const nowIso = () => new Date().toISOString();

  const mark = async (ids: number[], patch: TablesUpdate<"notifications">) => {
    if (!ids.length) return;
    const { error: e } = await admin.from("notifications").update(patch).in("id", ids);
    if (e) console.error("[telegram] mark", e.message);
  };
  const release = async (list: Row[], at: string) => mark(list.map((r) => r.id), { tg_next_at: at });

  const byProfile = new Map<string, Row[]>();
  for (const r of rows) byProfile.set(r.profile_id, [...(byProfile.get(r.profile_id) ?? []), r]);
  const pending = [...byProfile.entries()];

  for (let i = 0; i < pending.length; i += 1) {
    const [profileId, list] = pending[i]!;
    if (Date.now() - started > budget) {
      await release(pending.slice(i).flatMap(([, l]) => l), nowIso());
      break;
    }
    const tg = (accounts ?? []).find((a) => a.profile_id === profileId);
    if (!tg || !tg.bot_started) {
      counts.skipped += list.length;
      await mark(list.map((r) => r.id), { tg_status: "skipped", tg_error: "no_telegram" });
      continue;
    }
    const prof = (profs ?? []).find((p) => p.id === profileId);
    // navbatga qo'yilgandan keyin bloklangan foydalanuvchiga yuborilmaydi
    if (prof?.is_blocked) {
      counts.skipped += list.length;
      await mark(list.map((r) => r.id), { tg_status: "skipped", tg_error: "blocked_user" });
      continue;
    }
    const locale = resolveTelegramLocale([prof?.locale, tg.language_code]);
    const t = makeT(locale);
    const tEnum = makeTEnum(t);
    const now = Date.now();
    const salaryLabels = { negotiable: t("notifications.match.negotiable"), from: t("common.labels.salary_from"), to: t("common.labels.salary_to") };
    const periodOf = (type: string) => tEnum("salary_type_suffix", type);

    // xabarlar: moslik (jamlanadi) + boshqalar (alohida)
    type Msg = { rows: Row[]; html: string; markup: ReplyMarkup };
    const messages: Msg[] = [];
    const skippedIds: number[] = [];

    const workerSide = list.filter((r) => r.type === "new_matching_vacancy");
    const employerSide = list.filter((r) => r.type === "new_matching_worker");
    const others = list.filter((r) => !MATCH_TYPES.has(r.type));

    if (workerSide.length && ctx) {
      const items: (VacancyMatchItem & { slug?: string })[] = [];
      const valid: Row[] = [];
      for (const r of workerSide) {
        const p = rec(r.payload);
        const workerId = String(p.worker_id ?? "");
        const refs = Array.isArray(p.vacancies) ? (p.vacancies as Json[]).map((x) => String(rec(x).vacancy_id)) : [String(p.vacancy_id ?? "")];
        let any = false;
        if (subscriptionOk(ctx, profileId, "worker")) {
          for (const vid of refs) {
            const v = ctx.vacancies.get(vid);
            if (!vacancyStillOpen(v, now)) continue;
            const m = reasonsOf(ctx, workerId, vid);
            items.push({
              title: v.title,
              employer: v.companies?.name ?? (v.owner_profile_id ? (ctx.employers.get(v.owner_profile_id) ?? "") : ""),
              place: [localizedName(locale, v.regions), localizedName(locale, v.districts)].filter(Boolean).join(", "),
              salary: formatSalaryWithPeriod({ from: v.salary_from, to: v.salary_to, type: v.salary_type, negotiable: v.salary_negotiable }, locale, salaryLabels, periodOf),
              score: m.score ?? Number(p.score ?? 0),
              reasons: m.reasons,
            });
            any = true;
          }
        }
        if (any) valid.push(r);
        else skippedIds.push(r.id);
      }
      if (items.length) {
        items.sort((a, b) => b.score - a.score);
        const all = items.length > 1;
        messages.push({
          rows: valid,
          html: workerMatchHtml(t, items, items.length),
          markup: keyboard([[{ text: t(all ? "notifications.match.btn_all" : "notifications.match.btn_job"), url: trackedUrl(valid[0]!.open_token, all) }], [{ text: t("notifications.match.btn_settings"), url: `${miniAppBaseUrl()}/cabinet/alerts` }]]),
        });
      }
    } else skippedIds.push(...workerSide.map((r) => r.id));

    if (employerSide.length && ctx) {
      // vakansiya bo'yicha guruhlanadi
      const byVacancy = new Map<string, Row[]>();
      for (const r of employerSide) {
        const vid = String(rec(r.payload).vacancy_id ?? "");
        byVacancy.set(vid, [...(byVacancy.get(vid) ?? []), r]);
      }
      for (const [vid, group] of byVacancy) {
        const v = ctx.vacancies.get(vid);
        if (!vacancyStillOpen(v, now) || !subscriptionOk(ctx, profileId, "employer", vid)) {
          skippedIds.push(...group.map((r) => r.id));
          continue;
        }
        const items: WorkerMatchItem[] = [];
        for (const r of group) {
          for (const x of Array.isArray(rec(r.payload).workers) ? (rec(r.payload).workers as Json[]) : []) {
            const wid = String(rec(x).worker_id ?? "");
            const w = ctx.workers.get(wid);
            if (!w || !w.is_public || w.status === "not_looking") continue;
            const m = reasonsOf(ctx, wid, vid);
            const first = w.profiles?.first_name ?? "";
            const initial = (w.profiles?.last_name ?? "").slice(0, 1);
            items.push({
              name: [first, initial ? `${initial}.` : ""].filter(Boolean).join(" "),
              profession: w.profession_nodes ? localizedName(locale, w.profession_nodes) : (w.headline ?? ""),
              place: [localizedName(locale, w.regions), localizedName(locale, w.districts)].filter(Boolean).join(", "),
              experience: w.experience_level ? tEnum("experience_level", w.experience_level) : "",
              score: m.score ?? Number(rec(x).score ?? 0),
              reasons: m.reasons,
            });
          }
        }
        if (!items.length) {
          skippedIds.push(...group.map((r) => r.id));
          continue;
        }
        items.sort((a, b) => b.score - a.score);
        const all = items.length > 1;
        messages.push({
          rows: group,
          html: employerMatchHtml(t, v.title, items, items.length),
          markup: keyboard([[{ text: t(all ? "notifications.match.btn_candidates" : "notifications.match.btn_candidate"), url: trackedUrl(group[0]!.open_token, all) }], [{ text: t("notifications.match.btn_settings"), url: `${miniAppBaseUrl()}/cabinet/alerts` }]]),
        });
      }
    } else skippedIds.push(...employerSide.map((r) => r.id));

    for (const r of others) {
      let payload = r.payload;
      if (rec(r.payload).kind === "ai_alert") {
        const slug = jobSlugFromLink(r.link);
        const v = slug ? aiVacancies.get(slug) : undefined;
        // eski yozuvlarda havola bo'lmasa — avvalgidek yuboriladi; havola bor, lekin e'lon yopilgan/muddati o'tgan — yo'q
        const alertId = rec(r.payload).alert_id;
        if ((slug && !vacancyStillOpen(v, now)) || (typeof alertId === "string" && !activeAlerts.has(alertId))) {
          skippedIds.push(r.id);
          continue;
        }
        if (v?.salary_type) payload = { ...rec(r.payload), salary_type: v.salary_type } as typeof r.payload;
      }
      const stillLooking = rec(r.payload).kind === "still_looking";
      // ilovada javob bergan (xabar o'qilgan) yoki e'lonlarini yopgan — so'ralmaydi
      if (stillLooking && (r.read_at || !stillOpen.has(profileId))) {
        skippedIds.push(r.id);
        continue;
      }
      const rendered = renderNotification(r.type, payload, t, locale);
      const html = rendered.body ? `<b>${escapeHtml(rendered.title)}</b>\n${escapeHtml(rendered.body)}` : `<b>${escapeHtml(rendered.title)}</b>`;
      const markup = stillLooking ? stillLookingKeyboard(t, trackedUrl(r.open_token)) : keyboard([[{ text: t("notifications.telegram.open"), url: trackedUrl(r.open_token) }]]);
      messages.push({ rows: [r], html, markup });
    }

    if (skippedIds.length) {
      counts.skipped += skippedIds.length;
      await mark(skippedIds, { tg_status: "skipped", tg_error: "not_eligible" });
    }

    for (let m = 0; m < messages.length; m += 1) {
      const msg = messages[m]!;
      const result = await sendTelegramHtml(tg.telegram_user_id, msg.html, msg.markup);
      const ids = msg.rows.map((r) => r.id);
      if (result.ok) {
        counts.sent += ids.length;
        await mark(ids, { tg_status: "sent", telegram_sent_at: nowIso(), tg_error: null, tg_attempts: attemptsOf(msg.rows) + 1 });
      } else if (isTelegramBlockedError(result.code, result.description)) {
        // faqat hali yuborilmaganlari: shu ro'yxatda avval yuborilgan yoki o'tkazib yuborilganlari o'z holatida qoladi
        const rest = messages.slice(m).flatMap((x) => x.rows.map((r) => r.id));
        counts.blocked += rest.length;
        await admin.rpc("telegram_blocked", { p_profile_id: profileId });
        await mark(rest, { tg_status: "dead", tg_error: "bot_blocked" });
        break;
      } else if (result.code === 429) {
        // Telegram limiti: shu va qolgan xabarlar ko'rsatilgan vaqtdan keyin
        const at = new Date(Date.now() + Math.max(1, result.retryAfter ?? 5) * 1000).toISOString();
        counts.failed += ids.length;
        await release([...messages.slice(m).flatMap((x) => x.rows), ...pending.slice(i + 1).flatMap(([, l]) => l)], at);
        return counts;
      } else {
        counts.failed += ids.length;
        // jamlangan xabar: eng ko'p urinilgan yozuv bo'yicha (birinchisi bo'yicha emas) — cheksiz qayta urinish bo'lmaydi
        const attempts = attemptsOf(msg.rows) + 1;
        const dead = !result.transient || attempts >= MAX_ATTEMPTS;
        await mark(ids, {
          tg_status: dead ? "failed" : "queued",
          tg_attempts: attempts,
          tg_error: (result.description ?? `code_${result.code}`).slice(0, 200),
          tg_next_at: new Date(Date.now() + Math.min(60, 2 ** attempts) * 60_000).toISOString(),
        });
      }
      await sleep(40); // ~25 xabar/soniya
    }
  }
  return counts;
}
