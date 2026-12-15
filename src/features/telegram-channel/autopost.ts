import { CHANNEL_UTM } from "./entry";
import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { getServerEnv } from "@/lib/env";
import { makeT } from "@/lib/i18n/translate";
import { miniAppBaseUrl } from "@/lib/telegram/bot";
import { miniAppLink } from "@/lib/telegram/start-param";
import { channelChatId, editChannelPhoto, sendChannelMessage, setChannelButtons } from "./channel";
import { channelChatIdFrom } from "./media";
import { AUTOPOST_KEY, parseAutopost } from "./autopost-settings";
import { closedButtons, masterPost, sanitizeLine, vacancyPost, workerPost, type ChannelPost, type ChannelSocial, type LinkFn } from "./autopost-format";
import { socialLinks } from "@/lib/social";

/**
 * Kanal postidagi tugma havolasi. Kanalda web_app tugmasi ishlamaydi, shuning uchun BotFather'da asosiy Mini App yoqilgan
 * bo'lsa (Vercel: TELEGRAM_MAIN_APP=1) — t.me/<bot>?startapp=… : e'lon ilovaning o'zida, Telegram ichida, avtomatik kirish
 * bilan ochiladi (ega, 2026-11-18: "1-o'rinda Telegram mini app va kanal"). Yoqilmagan bo'lsa — avvalgidek sayt havolasi.
 * Sayt havolasida manba belgisi (`utm_source=telegram&utm_medium=kanal`): Telegram ichidagi brauzer referrer bermaydi —
 * belgisiz kanal tashriflari statistikada "to'g'ridan-to'g'ri" bo'lib ko'rinardi (analytics/source.ts).
 */
export { CHANNEL_UTM } from "./entry";

/** post ostidagi rasmiy sahifalar (ega, 2026-12-08: kanal va Instagram havolasi) — Vercel SOCIAL_*_URL dan */
function channelSocial(): ChannelSocial[] {
  return socialLinks(getServerEnv()).filter((s) => s.key === "telegram" || s.key === "instagram");
}

export function channelLink(base: string): LinkFn {
  const { TELEGRAM_MAIN_APP, TELEGRAM_BOT_USERNAME } = getServerEnv();
  const on = TELEGRAM_MAIN_APP === "1" || TELEGRAM_MAIN_APP === "true";
  return (path) => (on ? miniAppLink(path, TELEGRAM_BOT_USERNAME) : null) ?? `${base}${path}${path.includes("?") ? "&" : "?"}${CHANNEL_UTM}`;
}
import { resolveTelegramLocale } from "@/features/notifications/telegram";
import { MASTERS_ENABLED } from "@/features/masters/flags";
import { ageLabel } from "@/features/post/requirements";
import { STORE_REVIEW_PROFILE_ID } from "@/features/auth/store-review-config";

/**
 * Telegram kanalga avtomatik e'lon (0079): yangi chiqqan vakansiya — "ISH", ishchi e'loni (rezyume) — "ISHCHI".
 * Ega (2026-11-14): "har bir joylangan rezyume kanalga tashlansin; ish beruvchilar kanaliga — ishchi".
 *
 *  · Faqat oxirgi 24 soatda chiqqan/yangilangan va hozir ommaviy e'lonlar (eski e'lonlar to'plami kanalni to'ldirib
 *    yubormasin); har biri har kanalga BIR marta (channel_posts — unique).
 *  · Bir qadamda ko'pi bilan 4 ta post (Telegram cheklovi: kanalga daqiqasiga ~20); qolgani keyingi qadamda.
 *  · Muallifi bloklangan e'lon yuborilmaydi. Rasm (ish nomi, maosh, joylashuv, kompaniya, turi) va ostida to'liq matn
 *    (autopost-format.ts). Vakansiya telefoni — bosilsa qo'ng'iroq, faqat egasi kanal uchun rozi bo'lgani
 *    (vacancyChannelPhones). Ishchi e'lonida ism ham, raqam ham yo'q (ega, 2026-11-22: "kanalga nomeri bilan bormasin —
 *    Bog'lanish bossa nomer ochishga olib borsin") — tugma saytdagi e'londa raqam ochishga olib boradi.
 *  · Xato: 3 marta qayta urinadi; kanal darajasidagi xato (bot admin emas, kanal yo'q) — qadam to'xtaydi.
 * Ishga tushiruvchilar: fon navbati (tick) va sayt trafigi (moderation/sweep-trigger.ts).
 */
const FRESH_MS = 24 * 60 * 60 * 1000;
const PER_RUN = 4;
const MAX_ATTEMPTS = 3;
const STALE_CLAIM_MS = 10 * 60 * 1000;

type Db = ReturnType<typeof createAdminClient>;
/** master — usta e'loni (0090; ega, 2026-11-24: "ishchi e'lonlari kanaliga") */
type Entity = "vacancy" | "worker" | "master";

const one = <T,>(x: T | T[] | null | undefined): T | null => (Array.isArray(x) ? (x[0] ?? null) : (x ?? null));
const join = (...xs: (string | null | undefined)[]) => xs.filter((x): x is string => !!x).join(", ") || null;

export interface AutopostResult {
  posted: number;
  failed: number;
  stopped?: string;
  /** e'lon egalariga "E'loningiz joylandi" (rasm bilan) — yuborilganlar soni */
  notified?: number;
  /** yopilgan/qayta chiqqan e'lonlar postidagi tugmalar almashtirildi (syncChannelButtons) */
  synced?: number;
}

/** bir qadamda ko'pi bilan nechta egaga xabar (har biri boshqa chat — kanal cheklovi yo'q, lekin qadam qisqa bo'lsin) */
const OWNER_PER_RUN = 8;
const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

/**
 * E'lon egasiga Telegram bot orqali "✅ E'loningiz joylandi!" — e'lonning rasmi bilan (kanaldagi bilan bir xil rasm) va
 * "E'lonlarimni ko'rish" tugmasi (ega, 2026-11-17: "e'lon joylandimi — shunaqa rasm bo'lib kelsin… ikkalasi ham").
 * Faqat oxirgi 24 soatda ommaga chiqqan e'lonlar; har biri egasiga BIR marta (channel_posts, chat_id = "dm:<telegram id>");
 * egasi botni ishga tushirmagan yoki bloklangan bo'lsa — yuborilmaydi. Xato bo'lsa qayta urinilmaydi (shaxsiy xabar — muhim
 * emas, takror xabardan yaxshiroq).
 */
async function runOwnerNotices(db: Db, res: AutopostResult): Promise<void> {
  const since = new Date(Date.now() - FRESH_MS).toISOString();
  const base = miniAppBaseUrl();
  const [vacs, workers] = await Promise.all([
    db
      .from("vacancies")
      .select("id, slug, title, owner_profile_id, owner:profiles!vacancies_owner_profile_id_fkey(is_blocked)")
      .eq("status", "active")
      .gte("published_at", since)
      .order("published_at", { ascending: false })
      .limit(30),
    db
      .from("worker_profiles")
      .select("id, profile_id, custom_profession, profession:profession_nodes!worker_profiles_profession_node_id_fkey(name_uz), owner:profiles!worker_profiles_profile_id_fkey(is_blocked)")
      .eq("is_public", true)
      .gte("onboarding_completed_at", since)
      .order("onboarding_completed_at", { ascending: false })
      .limit(30),
  ]);
  type Item = { entity: Entity; id: string; owner: string; title: string; photo: string };
  const items: Item[] = [];
  for (const v of vacs.data ?? []) {
    if (!v.owner_profile_id || one(v.owner)?.is_blocked) continue;
    items.push({ entity: "vacancy", id: v.id, owner: v.owner_profile_id, title: sanitizeLine(v.title, 80), photo: `${base}/api/promo/vacancy/${encodeURIComponent(v.slug)}?f=post` });
  }
  for (const w of workers.data ?? []) {
    const title = sanitizeLine(w.custom_profession ?? one(w.profession)?.name_uz ?? null, 80);
    if (!title || one(w.owner)?.is_blocked) continue;
    items.push({ entity: "worker", id: w.id, owner: w.profile_id, title, photo: `${base}/api/promo/worker/${w.id}` });
  }
  if (!items.length) return;
  const owners = [...new Set(items.map((i) => i.owner))];
  const [{ data: accounts }, { data: profs }] = await Promise.all([
    db.from("telegram_accounts").select("profile_id, telegram_user_id, bot_started, language_code").in("profile_id", owners),
    db.from("profiles").select("id, locale").in("id", owners),
  ]);
  // allaqachon yuborilganlar bitta so'rov bilan o'tkazib yuboriladi (2026-12-02: oldin har qadamda har bir e'lon qayta
  // "insert" qilinib, unique xatosi bilan qaytardi — kuniga ~1000 ta 409 javob va ortiqcha bazaga murojaat)
  const keys = [...new Set((accounts ?? []).filter((a) => a.bot_started).map((a) => `dm:${a.telegram_user_id}`))];
  const { data: done } = keys.length
    ? await db.from("channel_posts").select("entity_id, chat_id").in("chat_id", keys).in("entity_id", items.map((i) => i.id))
    : { data: [] as { entity_id: string; chat_id: string }[] };
  const already = new Set((done ?? []).map((r) => `${r.chat_id}|${r.entity_id}`));
  let sent = 0;
  for (const item of items) {
    if (sent >= OWNER_PER_RUN) break;
    const tg = (accounts ?? []).find((a) => a.profile_id === item.owner);
    if (!tg?.bot_started) continue;
    const key = `dm:${tg.telegram_user_id}`;
    if (already.has(`${key}|${item.id}`)) continue;
    const { data: claimed, error } = await db
      .from("channel_posts")
      .insert({ entity_type: item.entity, entity_id: item.id, chat_id: key, status: "claimed", attempts: 1 })
      .select("id")
      .maybeSingle();
    if (error || !claimed) continue; // allaqachon yuborilgan (unique)
    sent += 1;
    const t = makeT(resolveTelegramLocale([(profs ?? []).find((p) => p.id === item.owner)?.locale, tg.language_code]));
    const caption = t(`bot.owner_post.${item.entity}`, { title: escapeHtml(item.title) });
    const r = await sendChannelMessage({
      chatId: String(tg.telegram_user_id),
      html: caption,
      caption,
      photo: item.photo,
      button: { text: t("bot.owner_post.button"), url: `${base}/cabinet/elonlar` },
      webApp: true,
    });
    await db
      .from("channel_posts")
      .update(r.ok ? { status: "posted", message_id: r.messageId, posted_at: new Date().toISOString() } : { status: "failed", attempts: MAX_ATTEMPTS, error: r.description.slice(0, 300) })
      .eq("id", claimed.id);
    if (r.ok) res.notified = (res.notified ?? 0) + 1;
  }
}

/**
 * Kanaldagi vakansiya raqami (ega, 2026-11-20: "telefon nomerlar 100% ko'rinsin, kanalga nomer kelmayapti"):
 *  · e'londa yozilgan raqam (vacancy_contacts) — ko'rsatilsin (show_phone) va kanal tilga olingan rozilik bilan
 *    saqlangan bo'lsa (channel_phone_at, 0083; hozirgi oddiy forma har saqlashda yozadi). Eski rozilik — raqamsiz;
 *  · e'londa raqam qatori yo'q (to'liq forma) — kompaniya / ish beruvchi aloqa raqami: onboarding'da majburiy va
 *    "E'lonlarda ko'rsatiladi" deb yoziladi; saytda ham shu raqam ochiq (0084 listing_phones_public).
 * 0083 qo'llanmagan bo'lsa (ustun yo'q) — xato yutiladi, e'lonlar raqamsiz ketadi.
 */
async function vacancyChannelPhones(db: Db, rows: { id: string; owner: string | null; companyPhone: string | null }[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!rows.length) return out;
  const { data, error } = await db.from("vacancy_contacts").select("vacancy_id, phone, show_phone, channel_phone_at").in("vacancy_id", rows.map((r) => r.id));
  if (error) return out;
  const own = new Map((data ?? []).map((c) => [c.vacancy_id, c]));
  for (const c of own.values()) if (c.show_phone && c.channel_phone_at && c.phone) out.set(c.vacancy_id, c.phone);
  const bare = rows.filter((r) => !own.has(r.id));
  if (!bare.length) return out;
  const owners = [...new Set(bare.map((r) => r.owner).filter((x): x is string => !!x))];
  const { data: emp } = owners.length ? await db.from("employer_profiles").select("profile_id, contact_phone").in("profile_id", owners) : { data: [] };
  for (const r of bare) {
    const phone = r.companyPhone ?? (emp ?? []).find((e) => e.profile_id === r.owner)?.contact_phone ?? null;
    if (phone) out.set(r.id, phone);
  }
  return out;
}

async function vacancyPosts(db: Db, ids: string[] | null, since: string): Promise<Map<string, ChannelPost>> {
  let q = db
    .from("vacancies")
    .select(
      "id, slug, title, description, experience_min_months, salary_from, salary_to, salary_type, salary_negotiable, schedule, is_remote, custom_profession, gender, age_min, age_max, work_time_from, work_time_to, owner_profile_id, company:companies!vacancies_company_id_fkey(name, phone), region:regions!vacancies_region_id_fkey(name_uz), district:districts!vacancies_district_id_fkey(name_uz), profession:profession_nodes!vacancies_profession_node_id_fkey(name_uz), owner:profiles!vacancies_owner_profile_id_fkey(is_blocked)",
    )
    .eq("status", "active")
    // do'kon tekshiruvchisining sinov e'lonlari kanalga chiqmaydi (store-review-config.ts)
    .neq("owner_profile_id", STORE_REVIEW_PROFILE_ID);
  q = ids ? q.in("id", ids) : q.gte("published_at", since).order("published_at", { ascending: false }).limit(50);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const t = makeT("uz");
  const base = miniAppBaseUrl();
  const link = channelLink(base);
  const social = channelSocial();
  const phones = await vacancyChannelPhones(db, (data ?? []).map((v) => ({ id: v.id, owner: v.owner_profile_id, companyPhone: one(v.company)?.phone ?? null })));
  const out = new Map<string, ChannelPost>();
  for (const v of data ?? []) {
    if (one(v.owner)?.is_blocked) continue;
    out.set(
      v.id,
      vacancyPost(
        {
          slug: v.slug,
          title: v.title,
          company: one(v.company)?.name ?? null,
          place: join(one(v.district)?.name_uz, one(v.region)?.name_uz),
          remote: v.is_remote,
          salaryFrom: v.salary_from,
          salaryTo: v.salary_to,
          salaryType: v.salary_type,
          negotiable: v.salary_negotiable,
          schedule: v.schedule && v.schedule !== "negotiable" ? t(`enums.work_schedule.${v.schedule}`) : null,
          profession: v.custom_profession ?? one(v.profession)?.name_uz ?? null,
          description: v.description,
          experienceMonths: v.experience_min_months,
          phone: phones.get(v.id) ?? null,
          // jinsi, yosh chegarasi, ish vaqti (ega, 2026-11-24)
          workTime: v.work_time_from && v.work_time_to ? `${v.work_time_from.slice(0, 5)}–${v.work_time_to.slice(0, 5)}` : null,
          gender: v.gender ? t(`easy.vguide.${v.gender}`) : null,
          age: ageLabel({ min: v.age_min, max: v.age_max }, t),
        },
        t,
        base,
        link,
        social,
      ),
    );
  }
  return out;
}

/** E'lon matnidagi ✅ bandlar (jinsi va yoshi, kasbga xos javoblar, izoh) — raqam va havolasiz, 6 tagacha */
export function aboutNotes(about: string | null | undefined): string[] {
  return (about ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith("✅"))
    .map((l) => sanitizeLine(l.replace(/^✅\s*/u, ""), 80))
    // raqami olib tashlangan "Tel:" kabi bo'sh yorliqlar — tashlanadi
    .filter((l) => l && !/^(?:tel|telefon|nomer|raqam|aloqa|тел|телефон|номер|phone|contact)\s*[:.-]?$/iu.test(l))
    .slice(0, 6);
}

async function workerPosts(db: Db, ids: string[] | null, since: string): Promise<Map<string, ChannelPost>> {
  let q = db
    .from("worker_profiles")
    .select(
      "id, headline, about, custom_profession, experience_level, profession:profession_nodes!worker_profiles_profession_node_id_fkey(name_uz), region:regions!worker_profiles_region_id_fkey(name_uz), district:districts!worker_profiles_district_id_fkey(name_uz), prefs:worker_preferences(salary_expected, salary_min, salary_type, schedules), owner:profiles!worker_profiles_profile_id_fkey(is_blocked)",
    )
    .eq("is_public", true)
    .not("onboarding_completed_at", "is", null)
    .neq("profile_id", STORE_REVIEW_PROFILE_ID);
  q = ids ? q.in("id", ids) : q.gte("updated_at", since).order("updated_at", { ascending: false }).limit(50);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const t = makeT("uz");
  const base = miniAppBaseUrl();
  const link = channelLink(base);
  const social = channelSocial();
  const out = new Map<string, ChannelPost>();
  for (const w of data ?? []) {
    if (one(w.owner)?.is_blocked) continue;
    const profession = w.custom_profession ?? one(w.profession)?.name_uz ?? null;
    // kasbi noma'lum e'lon — kanalda ma'nosiz ("ISHCHI" va bo'sh sarlavha)
    if (!profession) continue;
    const prefs = one(w.prefs);
    out.set(
      w.id,
      workerPost(
        {
          id: w.id,
          profession,
          headline: w.headline,
          place: join(one(w.district)?.name_uz, one(w.region)?.name_uz),
          experience: w.experience_level ? t(`enums.experience_level.${w.experience_level}`) : null,
          salary: prefs?.salary_expected ?? prefs?.salary_min ?? null,
          salaryType: prefs?.salary_type ?? null,
          schedules: (prefs?.schedules ?? []).filter((s) => s !== "negotiable").map((s) => t(`enums.work_schedule.${s}`)),
          notes: aboutNotes(w.about),
        },
        t,
        base,
        link,
        social,
      ),
    );
  }
  return out;
}

/**
 * Usta e'lonlari (ega, 2026-11-24): faqat faol, haqiqiy (demo emas), egasi bloklanmagan; oxirgi 24 soatda chiqqanlari.
 * Rasm — e'lon rasmi (AI, 0089) yoki birinchi ish namunasi; ism va telefon yo'q (raqam saytda).
 */
async function masterPosts(db: Db, ids: string[] | null, since: string): Promise<Map<string, ChannelPost>> {
  let q = db
    .from("master_listings")
    .select(
      "id, slug, title, services, description, experience_years, price_from, price_to, price_negotiable, photos, category:master_categories(slug, name_uz), region:regions(name_uz), district:districts(name_uz), owner:profiles!master_listings_owner_profile_id_fkey(is_blocked)",
    )
    .eq("status", "active")
    .eq("is_demo", false)
    .neq("owner_profile_id", STORE_REVIEW_PROFILE_ID);
  q = ids ? q.in("id", ids) : q.gte("published_at", since).order("published_at", { ascending: false }).limit(50);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const rows = (data ?? []).filter((m) => !one(m.owner)?.is_blocked && one(m.category)?.name_uz);
  const { data: imgs } = rows.length
    ? await db.from("listing_images").select("entity_id, image_url").eq("entity", "master").eq("status", "ready").in("entity_id", rows.map((m) => m.id))
    : { data: [] };
  const cover = new Map((imgs ?? []).filter((i) => i.image_url).map((i) => [i.entity_id, i.image_url as string]));
  const t = makeT("uz");
  const base = miniAppBaseUrl();
  const link = channelLink(base);
  const social = channelSocial();
  const out = new Map<string, ChannelPost>();
  for (const m of rows) {
    out.set(
      m.id,
      masterPost(
        {
          slug: m.slug,
          category: one(m.category)!.name_uz,
          categorySlug: one(m.category)?.slug ?? null,
          title: m.title,
          services: m.services ?? [],
          place: join(one(m.district)?.name_uz, one(m.region)?.name_uz),
          experienceYears: m.experience_years,
          priceFrom: m.price_from,
          priceTo: m.price_to,
          negotiable: m.price_negotiable,
          description: m.description,
          // ish namunasi — ochiq bucket (vacancy-photos), manzil shu klient orqali
          photo: cover.get(m.id) ?? (m.photos?.[0] ? db.storage.from("vacancy-photos").getPublicUrl(m.photos[0]).data.publicUrl : null),
        },
        t,
        base,
        link,
        social,
      ),
    );
  }
  return out;
}

const BUILDERS: Record<Entity, (db: Db, ids: string[] | null, since: string) => Promise<Map<string, ChannelPost>>> = {
  vacancy: vacancyPosts,
  worker: workerPosts,
  master: masterPosts,
};

/** Bir turdagi e'lonlar: avval qayta urinishlar, keyin yangilari; har birini "band qilib" (unique) yuboradi */
async function runEntity(db: Db, entity: Entity, chatId: string, budget: number, res: AutopostResult): Promise<number> {
  const since = new Date(Date.now() - FRESH_MS).toISOString();
  const build = BUILDERS[entity];

  // 1) qayta urinish: xato bo'lgan yoki "band qilingan"u yuborilmay qolgan (jarayon uzilgan) yozuvlar
  const { data: retry } = await db
    .from("channel_posts")
    .select("id, entity_id, status, attempts, created_at")
    .eq("entity_type", entity)
    .eq("chat_id", chatId)
    .in("status", ["failed", "claimed"])
    .lt("attempts", MAX_ATTEMPTS)
    .gte("created_at", since)
    .limit(10);
  const retriable = (retry ?? []).filter((r) => r.status === "failed" || Date.now() - new Date(r.created_at).getTime() > STALE_CLAIM_MS);

  // 2) yangilari: hali hech qachon yuborilmaganlar
  const fresh = await build(db, null, since);
  const known = fresh.size
    ? new Set(((await db.from("channel_posts").select("entity_id").eq("entity_type", entity).eq("chat_id", chatId).in("entity_id", [...fresh.keys()])).data ?? []).map((r) => r.entity_id))
    : new Set<string>();
  const queue: { id: string; post: ChannelPost; retryId?: number; attempts?: number }[] = [];
  if (retriable.length) {
    const again = await build(db, retriable.map((r) => r.entity_id), since);
    for (const r of retriable) {
      const post = again.get(r.entity_id);
      if (post) queue.push({ id: r.entity_id, post, retryId: r.id, attempts: r.attempts });
      // e'lon endi ommaviy emas (yopilgan, bloklangan) — qayta urinilmaydi
      else await db.from("channel_posts").update({ status: "failed", attempts: MAX_ATTEMPTS, error: "not_public" }).eq("id", r.id);
    }
  }
  for (const [id, post] of fresh) if (!known.has(id)) queue.push({ id, post });

  let used = 0;
  for (const item of queue) {
    if (used >= budget) break;
    let rowId = item.retryId;
    const attempts = (item.attempts ?? 0) + 1;
    if (rowId) {
      // boshqa server nusxasi ham shu yozuvni olmasin: holat va urinish soni bo'yicha shartli yangilash
      const { data: took } = await db
        .from("channel_posts")
        .update({ status: "claimed", attempts })
        .eq("id", rowId)
        .eq("attempts", item.attempts ?? 0)
        .select("id");
      if (!took?.length) continue;
    } else {
      const { data: claimed, error } = await db.from("channel_posts").insert({ entity_type: entity, entity_id: item.id, chat_id: chatId, status: "claimed", attempts }).select("id").maybeSingle();
      if (error || !claimed) continue; // allaqachon boshqa nusxa band qilgan (unique)
      rowId = claimed.id;
    }
    used += 1;
    // kanal sozlanmagan / bot huquqi yo'q — qolganlarini hozir urinmaymiz (admin "Telegram kanal" sahifasida ko'radi)
    if (await sendClaimed(db, rowId, chatId, item.post, res)) return budget;
  }
  return used;
}

/** Band qilingan yozuv bo'yicha kanalga yuborish va natijani yozish. true — kanal darajasidagi xato (qadam to'xtasin) */
async function sendClaimed(db: Db, rowId: number, chatId: string, post: ChannelPost, res: AutopostResult): Promise<boolean> {
  const sent = await sendChannelMessage({ chatId, html: post.html, button: post.button, extraButton: post.postButton, photo: post.photo, caption: post.caption });
  if (sent.ok) {
    await db.from("channel_posts").update({ status: "posted", message_id: sent.messageId, posted_at: new Date().toISOString(), error: null }).eq("id", rowId);
    res.posted += 1;
    return false;
  }
  await db
    .from("channel_posts")
    .update({ status: "failed", error: sent.description.slice(0, 300) })
    .eq("id", rowId);
  res.failed += 1;
  if (sent.channelLevel) res.stopped = sent.description;
  return !!sent.channelLevel;
}

/**
 * Qayta joylangan e'lon kanalga yana chiqadigan oraliq: bitta e'lon kanalda kuniga ko'pi bilan bir marta (ketma-ket
 * qayta joylash kanalni to'ldirib yubormasin).
 */
export const REPOST_AFTER_MS = 24 * 60 * 60 * 1000;

/**
 * Bitta e'lon uchun kanaldagi "o'rin"ni band qilish: hali yuborilmagan — yangi yozuv; avval yuborilgan — oxirgi post
 * REPOST_AFTER_MS dan eski bo'lsa o'sha yozuv qayta band qilinadi; urinishlari tugab xato bilan qolgan — darhol. Shartli
 * yangilash (holat va vaqt bo'yicha) — ikki server nusxasi bir vaqtda ololmaydi. null — yaqinda yuborilgan, navbatdagi
 * qayta urinishda yoki boshqa nusxa band qildi.
 */
async function claimSlot(db: Db, entity: Entity, id: string, chatId: string): Promise<number | null> {
  const { data: row } = await db
    .from("channel_posts")
    .select("id, status, attempts, posted_at")
    .eq("entity_type", entity)
    .eq("entity_id", id)
    .eq("chat_id", chatId)
    .maybeSingle();
  if (!row) {
    const { data: claimed, error } = await db.from("channel_posts").insert({ entity_type: entity, entity_id: id, chat_id: chatId, status: "claimed", attempts: 1 }).select("id").maybeSingle();
    return error || !claimed ? null : claimed.id;
  }
  const cutoff = new Date(Date.now() - REPOST_AFTER_MS).toISOString();
  const reset = { status: "claimed", attempts: 1, created_at: new Date().toISOString(), posted_at: null, message_id: null, error: null };
  const base = db.from("channel_posts").update(reset).eq("id", row.id);
  let took: { id: number }[] | null = null;
  if (row.status === "posted" && row.posted_at && row.posted_at < cutoff) {
    ({ data: took } = await base.eq("status", "posted").lt("posted_at", cutoff).select("id"));
  } else if (row.status === "failed" && row.attempts >= MAX_ATTEMPTS) {
    ({ data: took } = await base.eq("status", "failed").gte("attempts", MAX_ATTEMPTS).select("id"));
  }
  return took?.length ? row.id : null;
}

/**
 * E'lon joylangan zahoti (joylash amali → after): shu e'lon kanalga darhol — fon navbatini kutmaydi (ega, 2026-11-20:
 * "e'lon joylagandan keyin srazu kanalga xabar bormayapti"). Qayta joylangan (yangilangan) e'lon ham yana chiqadi, oxirgi
 * postidan REPOST_AFTER_MS o'tgan bo'lsa. E'lon hozir ommaviy bo'lmasa (tekshiruvda, ish beruvchi tasdig'ini kutmoqda) —
 * hech narsa qilmaydi: tasdiqlangach oddiy navbat yuboradi. Kanal sozlamasi (o'chirilgan tur, alohida kanal) hisobga
 * olinadi. Hech qachon xato otmaydi.
 */
export async function postListingNow(entity: Entity, id: string): Promise<AutopostResult> {
  const res: AutopostResult = { posted: 0, failed: 0 };
  if (!getServerEnv().TELEGRAM_BOT_TOKEN || !process.env.SUPABASE_SERVICE_ROLE_KEY) return res;
  // ustalar bo'limi yashirin (ega, 2026-11-24) — kanalga ham chiqmaydi
  if (entity === "master" && !MASTERS_ENABLED) return res;
  try {
    const db = createAdminClient();
    const { data: row } = await db.from("app_settings").select("value").eq("key", AUTOPOST_KEY).maybeSingle();
    const cfg = parseAutopost(row?.value);
    // ustalar — ishchi e'lonlari kanaliga (o'sha sozlama)
    const on = entity === "vacancy" ? cfg.jobs : cfg.workers;
    const chatId = on ? (channelChatIdFrom(entity === "vacancy" ? cfg.jobsChat : cfg.workersChat) ?? channelChatId()) : null;
    if (!chatId) return res;
    const since = new Date(Date.now() - FRESH_MS).toISOString();
    const post = (await BUILDERS[entity](db, [id], since)).get(id);
    if (!post) return res;
    const rowId = await claimSlot(db, entity, id, chatId);
    if (rowId) await sendClaimed(db, rowId, chatId, post, res);
  } catch (e) {
    console.error("[channel-autopost] now", e instanceof Error ? e.message : e);
  }
  if (res.posted || res.failed) console.info("[channel-autopost] now", entity, res);
  return res;
}

/**
 * E'lon rasmi (AI) tayyor bo'ldi — kanalda allaqachon chiqqan postlarning rasmi yangisiga almashtiriladi (matn va tugma
 * o'zgarmaydi). E'lon egasiga yuborilgan shaxsiy xabar (dm:) tegilmaydi. Hech qachon xato otmaydi; almashtirilganlar soni.
 */
export async function refreshChannelPhoto(entity: Entity, id: string, version: string): Promise<number> {
  if (!getServerEnv().TELEGRAM_BOT_TOKEN || !process.env.SUPABASE_SERVICE_ROLE_KEY) return 0;
  try {
    const db = createAdminClient();
    const { data: rows } = await db.from("channel_posts").select("chat_id, message_id").eq("entity_type", entity).eq("entity_id", id).eq("status", "posted").not("message_id", "is", null);
    const targets = (rows ?? []).filter((r) => r.message_id && !r.chat_id.startsWith("dm:"));
    if (!targets.length) return 0;
    const since = new Date(Date.now() - FRESH_MS).toISOString();
    const post = (await BUILDERS[entity](db, [id], since)).get(id);
    if (!post?.photo) return 0;
    const photo = `${post.photo}${post.photo.includes("?") ? "&" : "?"}img=${encodeURIComponent(version)}`;
    let done = 0;
    for (const r of targets) {
      if (await editChannelPhoto({ chatId: r.chat_id, messageId: r.message_id!, photo, caption: post.caption ?? post.html, button: post.button, extraButton: post.postButton })) done += 1;
    }
    return done;
  } catch (e) {
    console.error("[channel-autopost] photo", e instanceof Error ? e.message : e);
    return 0;
  }
}

/*
 * Kanal posti e'lon holatiga mos (ega, 2026-12-15: «telegramdan Bog'lanish tugmasini bossam "sahifa topilmadi" chiqyapti»).
 * E'lon kanalga chiqqach egasi uni o'chirsa, to'xtatsa yoki yopsa, post kanalda qolardi va tugmasi bo'sh sahifaga olib borardi.
 * Endi: e'lon ommaviy emas (BUILDERS uni yasamaydi) — tugma «🔒 E'lon yopilgan — boshqa …» (closedButtons) va
 * channel_posts.error = 'closed' belgisi; e'lon qayta chiqdi — asl tugmalar qaytadi, belgi olib tashlanadi.
 * Post o'chirilmaydi (48 soat cheklovi va kanal tarixi), faqat tugmasi almashadi.
 *   · egasi amalidan keyin darhol — syncListingChannelPosts (cabinet/actions.ts, after);
 *   · qolganlari (admin yashirgani, «Ish topdim», muddati tugagani, eski postlar) — har qadamda, 10 daqiqada bir.
 */
const CLOSED_MARK = "closed";
const SYNC_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const SYNC_EVERY_MS = 10 * 60 * 1000;
const SYNC_PER_RUN = 12;
let syncNextAt = 0;
/** faqat testlar uchun: 10 daqiqalik oraliqni boshidan boshlash */
export function resetChannelSyncThrottle(): void {
  syncNextAt = 0;
}

type PostRow = { id: number; entity_type: string; entity_id: string; chat_id: string; message_id: number | null; error: string | null };

/** Ommaviy (kanalga chiqsa bo'ladigan) e'lonlar — arzon so'rov; BUILDERS bilan bir xil shartlar */
async function liveIds(db: Db, entity: Entity, ids: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100);
    const res =
      entity === "vacancy"
        ? await db.from("vacancies").select("id, owner:profiles!vacancies_owner_profile_id_fkey(is_blocked)").in("id", part).eq("status", "active").neq("owner_profile_id", STORE_REVIEW_PROFILE_ID)
        : entity === "worker"
          ? await db.from("worker_profiles").select("id, owner:profiles!worker_profiles_profile_id_fkey(is_blocked)").in("id", part).eq("is_public", true).not("onboarding_completed_at", "is", null).neq("profile_id", STORE_REVIEW_PROFILE_ID)
          : await db.from("master_listings").select("id, owner:profiles!master_listings_owner_profile_id_fkey(is_blocked)").in("id", part).eq("status", "active").eq("is_demo", false).neq("owner_profile_id", STORE_REVIEW_PROFILE_ID);
    if (res.error) throw new Error(res.error.message);
    for (const r of res.data ?? []) if (!one(r.owner)?.is_blocked) out.add(r.id);
  }
  return out;
}

async function syncRows(db: Db, rows: PostRow[]): Promise<number> {
  const t = makeT("uz");
  const link = channelLink(miniAppBaseUrl());
  const since = new Date(Date.now() - FRESH_MS).toISOString();
  const todo: { row: PostRow; entity: Entity; close: boolean }[] = [];
  for (const entity of ["vacancy", "worker", "master"] as const) {
    const mine = rows.filter((r) => r.entity_type === entity);
    if (!mine.length) continue;
    const live = await liveIds(db, entity, [...new Set(mine.map((r) => r.entity_id))]);
    for (const row of mine) {
      const closed = row.error === CLOSED_MARK;
      if (!live.has(row.entity_id) && !closed) todo.push({ row, entity, close: true });
      else if (live.has(row.entity_id) && closed) todo.push({ row, entity, close: false });
    }
  }
  let done = 0;
  for (const { row, entity, close } of todo.slice(0, SYNC_PER_RUN)) {
    let rows2: { text: string; url: string }[][];
    if (close) rows2 = closedButtons(entity, t, link);
    else {
      const post = (await BUILDERS[entity](db, [row.entity_id], since)).get(row.entity_id);
      if (!post) continue;
      rows2 = [[post.button], ...(post.postButton ? [[post.postButton]] : [])];
    }
    const r = await setChannelButtons({ chatId: row.chat_id, messageId: row.message_id!, rows: rows2 });
    if (r === "fail") continue;
    // post kanaldan o'chirilgan ("gone") — yopilgan deb belgilanadi, qayta urinilmaydi
    await db.from("channel_posts").update({ error: close || r === "gone" ? CLOSED_MARK : null }).eq("id", row.id);
    done += 1;
  }
  return done;
}

/** Bitta e'lonning kanal postlari (egasi o'chirgan/to'xtatgan/qayta yoqqanidan keyin). Hech qachon xato otmaydi */
export async function syncListingChannelPosts(entity: Entity, id: string): Promise<number> {
  if (!getServerEnv().TELEGRAM_BOT_TOKEN || !process.env.SUPABASE_SERVICE_ROLE_KEY) return 0;
  try {
    const db = createAdminClient();
    const { data } = await db
      .from("channel_posts")
      .select("id, entity_type, entity_id, chat_id, message_id, error")
      .eq("entity_type", entity)
      .eq("entity_id", id)
      .eq("status", "posted")
      .not("message_id", "is", null)
      .not("chat_id", "like", "dm:%");
    return data?.length ? await syncRows(db, data) : 0;
  } catch (e) {
    console.error("[channel-autopost] sync", e instanceof Error ? e.message : e);
    return 0;
  }
}

/** Oxirgi 30 kundagi barcha kanal postlari — 10 daqiqada bir (har server nusxasida) */
async function syncChannelButtons(db: Db, res: AutopostResult): Promise<void> {
  if (Date.now() < syncNextAt) return;
  syncNextAt = Date.now() + SYNC_EVERY_MS;
  const { data, error } = await db
    .from("channel_posts")
    .select("id, entity_type, entity_id, chat_id, message_id, error")
    .eq("status", "posted")
    .not("message_id", "is", null)
    .not("chat_id", "like", "dm:%")
    .gte("posted_at", new Date(Date.now() - SYNC_WINDOW_MS).toISOString())
    .order("posted_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(error.message);
  const n = data?.length ? await syncRows(db, data) : 0;
  if (n) res.synced = n;
}

/** Bir qadam: vakansiyalar, ishchi e'lonlari va ustalar (ishchilar kanaliga; sozlamaga ko'ra). Hech qachon xato otmaydi */
export async function runChannelAutopost(): Promise<AutopostResult> {
  const res: AutopostResult = { posted: 0, failed: 0 };
  if (!getServerEnv().TELEGRAM_BOT_TOKEN || !process.env.SUPABASE_SERVICE_ROLE_KEY) return res;
  try {
    const db = createAdminClient();
    const { data: row } = await db.from("app_settings").select("value").eq("key", AUTOPOST_KEY).maybeSingle();
    const cfg = parseAutopost(row?.value);
    const main = channelChatId();
    let budget = PER_RUN;
    const jobsChat = channelChatIdFrom(cfg.jobsChat) ?? main;
    if (cfg.jobs && jobsChat) budget -= await runEntity(db, "vacancy", jobsChat, budget, res);
    const workersChat = channelChatIdFrom(cfg.workersChat) ?? main;
    if (cfg.workers && workersChat && budget > 0 && !res.stopped) budget -= await runEntity(db, "worker", workersChat, budget, res);
    // ustalar (ega, 2026-11-24) — ishchi e'lonlari kanaliga; bo'lim yashirin bo'lsa (MASTERS_ENABLED) — joylanmaydi
    if (MASTERS_ENABLED && cfg.workers && workersChat && budget > 0 && !res.stopped) await runEntity(db, "master", workersChat, budget, res);
    // e'lon egalariga — kanal sozlamasidan qat'i nazar
    await runOwnerNotices(db, res);
    // yopilgan e'lonlar postidagi tugma (kanal sozlamasidan qat'i nazar — eski postlar ham)
    if (!res.stopped) await syncChannelButtons(db, res);
  } catch (e) {
    // 0079 qo'llanmagan (channel_posts yo'q) yoki tarmoq xatosi — keyingi qadamda yana
    console.error("[channel-autopost]", e instanceof Error ? e.message : e);
  }
  if (res.posted || res.failed || res.notified || res.synced) console.info("[channel-autopost]", res);
  return res;
}
