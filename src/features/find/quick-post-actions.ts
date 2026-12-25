"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { getSession } from "@/features/auth/session";
import { allowRate } from "@/lib/rate-limit";
import { clientIp, ipBucket, subjectHash } from "@/lib/security/request";
import { MESSAGE_MAX_CHARS } from "@/features/assistant/types";
import { publishWorkerListing } from "@/features/post/actions";
import { revalidatePath, updateTag } from "next/cache";
import { PUBLIC_FEED_TAG } from "@/lib/supabase/public";
import { workerListingSchema } from "@/features/post/schema";
import { publishWorkerAs } from "@/features/post/publish-core";
import { runAsGuest } from "@/features/post/guest-owner";
import { createBotPostLink } from "@/features/post/bot-handoff";
import { getAlertSubscriptions } from "@/features/alerts/queries";
import { getRegions } from "@/lib/reference";
import { buildPreview, preparePost } from "./quick-post-core";
import type { PostAnswers, PostOutcome, PostPreview, PostUnderstood } from "./quick-post-types";
import { isWorkerExtras, type WorkerExtras } from "@/features/post/requirements";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { newSecret, sha256hex } from "@/features/auth/telegram-web-login";

/**
 * Yordamchi orqali ishchi e'loni: matnni tushunish → oyna → "Tasdiqlash" (ko'rinishi) → "Joylash".
 * Joylash — mavjud `publishWorkerListing` orqali (bitta tranzaksiya, majburiy avtomatik tekshiruv, haqiqiy holat).
 * Himoya: bloklangan — yo'q; soatlik limit (kirgan — 120, mehmon IP bo'yicha — 200). Matn serverda saqlanmaydi.
 */

type Out<T> = { ok: true; data: T } | { ok: false; error: string };

async function guard(): Promise<{ ok: true; session: Awaited<ReturnType<typeof getSession>> } | { ok: false; error: "forbidden" | "rate_limited" }> {
  const session = await getSession();
  if (session?.profile.is_blocked) return { ok: false, error: "forbidden" };
  const key = session ? `quick_post:${session.userId}` : `quick_post_ip:${subjectHash("ip", ipBucket(clientIp(await headers())))}`;
  if (!(await allowRate(key, session ? 120 : 200, 3600))) return { ok: false, error: "rate_limited" };
  return { ok: true, session };
}

/** answering — «Qanday ish qilasiz?» savoliga javob (yaqin kasblar taklif qilinadi) */
const prepareSchema = z.object({ text: z.string().trim().max(MESSAGE_MAX_CHARS), answering: z.boolean().optional() });

export async function quickPostPrepare(input: unknown): Promise<Out<PostUnderstood>> {
  const parsed = prepareSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const g = await guard();
  if (!g.ok) return g;
  try {
    return { ok: true, data: await preparePost({ text: parsed.data.text, session: g.session, answering: parsed.data.answering }) };
  } catch (e) {
    console.error(JSON.stringify({ quick_post_prepare_error: e instanceof Error ? e.message.slice(0, 160) : "error" }));
    return { ok: false, error: "search_failed" };
  }
}

const phoneSchema = z.string().regex(/^\+998\d{9}$/);

const answersSchema = z.object({
  professionId: z.uuid(),
  firstName: z.string().trim().min(2).max(60),
  lastName: z.string().trim().max(60),
  regionId: z.uuid(),
  districtId: z.uuid().nullable(),
  // ixtiyoriy (2026-12-16: chatdagi e'londa faqat kasb, viloyat, telefon majburiy)
  experience: z.enum(["none", "lt1", "1_3", "3plus"]).nullable().default(null),
  // e'londagi raqam: oynada qo'lda yoziladi, majburiy; ikkinchisi ixtiyoriy (bir xil bo'lsa — saqlanmaydi)
  phone: phoneSchema,
  phone2: phoneSchema.nullable(),
  /** tekshirish oynasida yaratilgan AI rasm qoralamasi (joylanganda e'longa) */
  imageDraft: z.uuid().nullable().optional(),
  /** "Izoh" bandlari (mijozda tartibga keltirilgan; serverda yana tozalanadi) */
  notes: z.array(z.string().max(80)).max(8).optional(),
  /** kasbga xos javoblar (guvohnoma toifasi, mashina, transport, asboblar) */
  extras: z.custom<WorkerExtras>((x) => isWorkerExtras(x)).optional(),
  /** jinsi va yoshi — e'londa birinchi ✅ band; profilda jinsi bo'lmasa — u ham yoziladi */
  gender: z.enum(["male", "female"]).nullable().optional(),
  age: z.number().int().min(14).max(80).nullable().optional(),
  /** kutilayotgan oylik, so'm (ega, 2026-12-25: «kutilayotgan maoshni so'ramadi») */
  salary: z.number().int().min(100_000).max(1_000_000_000).nullable().optional(),
});

/** "Tasdiqlash": e'lon qanday ko'rinishi (joylanadigan matnning o'zi) */
export async function quickPostPreview(input: unknown): Promise<Out<PostPreview>> {
  const parsed = answersSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const g = await guard();
  if (!g.ok) return g;
  try {
    const preview = await buildPreview(g.session, parsed.data);
    return preview ? { ok: true, data: preview } : { ok: false, error: "validation" };
  } catch (e) {
    console.error(JSON.stringify({ quick_post_preview_error: e instanceof Error ? e.message.slice(0, 160) : "error" }));
    return { ok: false, error: "generic" };
  }
}

/** chat javoblari → ishchi e'loni (kirgan va mehmon uchun bir xil; botga o'tadigan e'lon ham shu) */
function toWorkerInput(a: z.infer<typeof answersSchema>, preview: PostPreview) {
  return {
    professionNodeId: a.professionId,
    customProfession: null,
    headline: preview.profession.slice(0, 80),
    regionId: a.regionId,
    districtId: a.districtId,
    remoteOk: false,
    firstName: a.firstName,
    lastName: a.lastName,
    about: preview.about.slice(0, 1000),
    experience: a.experience,
    // kutilayotgan oylik — chatda so'raladi (ega, 2026-12-25); aytilmagan yoki «Kelishiladi» — yo'q
    salary: a.salary ?? null,
    schedule: null,
    // ish beruvchilar qo'ng'iroq qilishi uchun (oynada aytiladi). 0081 dan keyin e'londa qo'lda yozilgan raqam(lar)
    // ko'rsatiladi va hisob raqamining ko'rinishi o'zgarmaydi; 0081 qo'llanmagan bazada — avvalgidek hisob raqami.
    showPhone: true,
    listingPhone: a.phone,
    listingPhone2: a.phone2 && a.phone2 !== a.phone ? a.phone2 : null,
    source: "ai" as const,
    imageDraft: a.imageDraft ?? null,
    // 0086 (ega, 2026-11-20: "menga faqat 1 ta e'lon joylay olyapman"): har joylash — yangi e'lon; shu kasb va hududda
    // e'loni bo'lsa — o'sha yangilanadi (takror e'lon bo'lmasin). Birinchi e'lon — asosiy.
    newListing: true,
  };
}

async function matchesHrefFor(a: { professionId: string; regionId: string; districtId: string | null }): Promise<string> {
  const regions = await getRegions();
  const matches = new URLSearchParams({ mode: "jobs", p: a.professionId });
  const slug = regions.find((r) => r.id === a.regionId)?.slug;
  if (slug) {
    matches.set("region", slug);
    matches.set("district", a.districtId ?? "all");
  }
  return `/search?${matches.toString()}`;
}

/** "Joylash": kirgan foydalanuvchi uchun; natija — haqiqiy holat (joylandi / tekshiruvda / rad etildi / to'lov kerak) */
export async function quickPostPublish(input: unknown): Promise<Out<PostOutcome>> {
  const parsed = answersSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const session = await getSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  if (session.profile.is_blocked) return { ok: false, error: "blocked" };
  const preview = await buildPreview(session, parsed.data);
  if (!preview) return { ok: false, error: "validation" };
  const a = parsed.data;
  const res = await publishWorkerListing(toWorkerInput(a, preview));
  if (!res.ok || !res.data) return { ok: false, error: res.ok ? "generic" : res.error };
  // profilda jinsi yo'q bo'lsa — e'londa aytilgani yoziladi (ishchi qidiruvidagi "Jinsi" filtri uchun); bor bo'lsa — tegilmaydi
  if (a.gender) {
    const { error: gErr } = await (await createClient()).from("profiles").update({ gender: a.gender }).eq("id", session.userId).is("gender", null);
    if (gErr) console.error("[quick-post] gender", gErr.code);
  }
  const [alerts, matchesHref] = await Promise.all([getAlertSubscriptions(session).catch(() => null), matchesHrefFor(a)]);
  const alert = alerts?.subs.worker.status ?? "off";
  return {
    ok: true,
    data: {
      workerId: res.data.workerId,
      info: { state: res.data.state, message: res.data.message, fields: res.data.fields, category: res.data.category, canAppeal: res.data.canAppeal },
      professionId: a.professionId,
      regionId: a.regionId,
      matchesHref,
      alert: alert === "active" || alert === "needs_bot" ? alert : "off",
    },
  };
}

/**
 * "Joylash" — mehmon (ega, 2026-12-25: «kirmasdan joylay versin»): kirish so'ralmaydi, e'lon mehmon hisobi nomidan joylanadi
 * (src/features/post/guest-owner.ts). Keyin shu brauzerda kirsa — e'lon o'z hisobiga o'tadi.
 */
export async function quickPostPublishGuest(input: unknown): Promise<Out<PostOutcome>> {
  const parsed = answersSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const g = await guard();
  if (!g.ok) return g;
  if (g.session) return { ok: false, error: "already_authenticated" };
  const preview = await buildPreview(null, parsed.data);
  if (!preview) return { ok: false, error: "validation" };
  const a = parsed.data;
  const w = workerListingSchema.safeParse({ ...toWorkerInput(a, preview), imageDraft: null });
  if (!w.success) return { ok: false, error: w.error.issues.some((i) => i.path[0] === "listingPhone") ? "phone_required" : "validation" };
  const res = await runAsGuest({ firstName: a.firstName, lastName: a.lastName }, async (db, ownerId) => {
    const out = await publishWorkerAs(db, ownerId, w.data, { source: "guest" });
    if (out.ok && a.gender) await db.from("profiles").update({ gender: a.gender }).eq("id", ownerId).is("gender", null);
    return out;
  });
  if (!res.ok || !res.data) return { ok: false, error: res.ok ? "generic" : res.error };
  updateTag(PUBLIC_FEED_TAG);
  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      workerId: res.data.workerId,
      info: { state: res.data.state, message: res.data.message, fields: res.data.fields, category: res.data.category, canAppeal: res.data.canAppeal },
      professionId: a.professionId,
      regionId: a.regionId,
      matchesHref: await matchesHrefFor(a),
      alert: "off",
      guest: true,
    },
  };
}

/** «Telegram bot orqali joylash» (mehmon): e'lon botga havola bilan o'tadi, bot o'sha Telegram hisobi nomidan joylaydi */
export async function quickPostBotLink(input: unknown): Promise<Out<{ url: string }>> {
  const parsed = answersSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const g = await guard();
  if (!g.ok) return g;
  const preview = await buildPreview(g.session, parsed.data);
  if (!preview) return { ok: false, error: "validation" };
  const w = workerListingSchema.safeParse({ ...toWorkerInput(parsed.data, preview), imageDraft: null });
  if (!w.success) return { ok: false, error: "validation" };
  if (!(await allowRate(`bot_post_link:${subjectHash("ip", ipBucket(clientIp(await headers())))}`, 20, 3600))) return { ok: false, error: "rate_limited" };
  const url = await createBotPostLink(createAdminClient(), { kind: "worker", input: w.data });
  return url ? { ok: true, data: { url } } : { ok: false, error: "generic" };
}

/*
 * Mehmon "Joylash"ni bosdi → kirish (0106; ega, 2026-12-10: "odamlar qolsin, e'lonini joylasin"). Javoblar serverda 1 soat
 * turadi: Telegram'dagi "Ochish" saytni boshqa brauzerda ochsa ham e'lon yo'qolmaydi. Kalit — havolada (`id.sir`), bazada
 * faqat xeshi; olish — faqat kirgandan keyin va bir marta (olingan zahoti o'chiriladi). Mehmonga IP bo'yicha soatiga 20 ta.
 */
const HANDOFF_TTL_MS = 60 * 60 * 1000;
const HANDOFF_TOKEN = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{43})$/;

export async function stashGuestPost(input: unknown): Promise<Out<{ token: string }>> {
  const parsed = answersSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const session = await getSession();
  if (session) return { ok: false, error: "already_authenticated" };
  if (!(await allowRate(`guest_post_stash:${subjectHash("ip", ipBucket(clientIp(await headers())))}`, 20, 3600))) return { ok: false, error: "rate_limited" };
  const admin = createAdminClient();
  const secret = newSecret();
  // rasm qoralamasi mehmonda bo'lmaydi; qolgani — joylashdagi bilan bir xil
  const answers = { ...parsed.data, imageDraft: null };
  const { data, error } = await admin.from("guest_post_handoffs").insert({ secret_hash: sha256hex(secret), answers }).select("id").single();
  if (error || !data) return { ok: false, error: "unavailable" };
  // eskilar (1 kundan) — shu yerda tozalanadi
  void admin.from("guest_post_handoffs").delete().lt("created_at", new Date(Date.now() - 24 * 3600 * 1000).toISOString()).then(() => undefined, () => undefined);
  return { ok: true, data: { token: `${data.id}.${secret}` } };
}

/** Kirib qaytdi: javoblar (bir marta). Kirmagan, kalit noto'g'ri yoki eskirgan — xato (mijoz shu qurilmadagi nusxaga qaytadi) */
export async function claimGuestPost(input: unknown): Promise<Out<PostAnswers>> {
  const m = HANDOFF_TOKEN.exec(typeof input === "string" ? input : "");
  if (!m) return { ok: false, error: "validation" };
  const session = await getSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  const { data } = await createAdminClient().from("guest_post_handoffs").delete().eq("id", m[1]!).eq("secret_hash", sha256hex(m[2]!)).select("answers, created_at").maybeSingle();
  if (!data || Date.now() - Date.parse(data.created_at) > HANDOFF_TTL_MS) return { ok: false, error: "expired" };
  const parsed = answersSchema.safeParse(data.answers);
  return parsed.success ? { ok: true, data: parsed.data as PostAnswers } : { ok: false, error: "validation" };
}
