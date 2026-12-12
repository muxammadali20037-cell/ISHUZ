"use server";

import { after } from "next/server";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { PUBLIC_FEED_TAG } from "@/lib/supabase/public";
import { getSession } from "@/features/auth/session";
import type { ActionResult } from "@/features/auth/actions";
import { errorCode } from "@/lib/utils";
import { ensureProfessionImagesSafe } from "@/lib/profession-images/server";
import { allowRate } from "@/lib/rate-limit";
import { moderateNow } from "@/features/moderation/service";
import { runBackgroundTickSafe } from "@/features/notifications/tick";
import { postListingNow } from "@/features/telegram-channel/autopost";
import { trackServer } from "@/features/analytics/server";
import { toListingStateInfo, type ListingStateInfo } from "./types";
import { keptWorkerFields, type ExistingWorker } from "./keep";
import { vacancyListingSchema, workerListingSchema } from "./schema";
import { finalizeVacancyPhoto } from "./photo-finalize";
import { attachDraftImage } from "@/features/listing-image/server";

type Entity = "vacancy" | "worker";

/**
 * Joylashdan keyin: tekshiruv kutilayotgan bo'lsa — darhol (vaqt cheklangan) moderatsiya, so'ng haqiqiy holat.
 * Ulgurmasa e'lon "tekshiruvda" qoladi va fon navbati davom ettiradi. Matching va Telegram — fonda (after).
 */
async function settle(entity: Entity, id: string, state: string): Promise<ListingStateInfo> {
  const supabase = await createClient();
  if (state === "moderation_pending" && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    await moderateNow(entity, id, 12_000).catch(() => null);
  }
  const { data } = await supabase.rpc("my_listing_state", { p_entity: entity, p_id: id });
  return data ? toListingStateInfo(data) : toListingStateInfo({ state });
}

/** Moderatsiya muallifni bloklagan bo'lsa (og'ir qoidabuzarlik) — joylash "bloklangan" bilan tugaydi */
async function blockedNow(userId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("is_blocked").eq("id", userId).maybeSingle();
  return !!data?.is_blocked;
}

/** Mavjud ishchi e'lonining batafsil qiymatlari (qisqa forma ularni jim almashtirmasligi uchun) */
async function loadExistingWorker(supabase: Awaited<ReturnType<typeof createClient>>, workerId: string): Promise<ExistingWorker | null> {
  const [{ data: w }, { data: pref }] = await Promise.all([
    supabase.from("worker_profiles").select("profession_node_id, custom_profession, headline, experience_level, remote_preference").eq("id", workerId).maybeSingle(),
    supabase.from("worker_preferences").select("schedules").eq("worker_id", workerId).maybeSingle(),
  ]);
  return w ? { ...w, schedules: pref?.schedules ?? null } : null;
}

/**
 * Ishchi e'lonini saqlash va joylash (bitta tranzaksiya — `save_simple_worker_listing`), so'ng majburiy moderatsiya.
 * Natija haqiqiy holat bilan qaytadi: listed / moderation_pending / review / rejected (sabab va maydon) / payment_required.
 */
export async function publishWorkerListing(input: unknown): Promise<ActionResult<ListingStateInfo & { workerId: string }>> {
  const parsed = workerListingSchema.safeParse(input);
  // raqamsiz (eski oyna) — "raqam kerak" (forma raqam bosqichiga qaytaradi)
  if (!parsed.success) return { ok: false, error: parsed.error.issues.some((i) => i.path[0] === "listingPhone") ? "phone_required" : "validation" };
  const session = await getSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  if (session.profile.is_blocked) return { ok: false, error: "blocked" };
  if (!(await allowRate(`publish:${session.userId}`, 20, 3600))) return { ok: false, error: "rate_limited" };
  const v = parsed.data;
  const supabase = await createClient();
  // qisqa forma o'zgartirmagan batafsil qiymatlar (aniq tajriba, sarlavha, jadvallar, "any") saqlanadi; yangi e'londa — yo'q
  const targetId = v.newListing ? null : (v.workerId ?? session.workerId);
  const existing = targetId ? await loadExistingWorker(supabase, targetId) : null;
  const kept = keptWorkerFields(existing, {
    professionNodeId: v.professionNodeId,
    customText: v.customProfession?.text ?? null,
    headline: v.headline ?? v.customProfession?.text ?? null,
    experience: v.experience,
    schedule: v.schedule,
    remoteOk: v.remoteOk,
  });
  const { data, error } = await supabase.rpc("save_simple_worker_listing", {
    p: {
      profession_node_id: v.professionNodeId,
      custom_profession: v.customProfession?.text ?? null,
      category_id: v.customProfession?.categoryId ?? null,
      headline: kept.headline,
      remote_preference: kept.remote_preference,
      region_id: v.regionId,
      district_id: v.districtId,
      remote: v.remoteOk,
      first_name: v.firstName,
      last_name: v.lastName,
      about: v.about,
      experience_level: kept.experience_level,
      salary_expected: v.salary,
      schedule: kept.schedule,
      show_phone: v.showPhone,
      // 0081: qo'lda yozilgan raqam(lar) e'londa (2026-11-18: majburiy)
      listing_phone: v.listingPhone,
      listing_phone2: v.listingPhone2 && v.listingPhone2 !== v.listingPhone ? v.listingPhone2 : null,
      // 0086: bir kishida bir nechta e'lon
      worker_id: v.workerId ?? null,
      new_listing: v.newListing ?? false,
    },
  });
  if (error || !data) return { ok: false, error: errorCode(error) };
  const res = data as { worker_id: string; state: string };
  // tekshirish sahifasida tanlangan AI rasm — e'longa (kanal posti undan keyin, rasm bilan chiqadi)
  if (v.imageDraft) await attachDraftImage("worker", v.imageDraft, res.worker_id, session.userId);
  const info = await settle("worker", res.worker_id, res.state);
  if (await blockedNow(session.userId)) {
    revalidatePath("/", "layout");
    return { ok: false, error: "blocked" };
  }
  after(async () => {
    // kanalga — darhol (qayta joylangan e'lon ham, kuniga bir marta); fon navbati og'ir bo'lsa kanal kutib qolmasin
    if (info.state === "listed") await postListingNow("worker", res.worker_id);
    await trackServer("post_publish", session.userId, { entity: "worker", source: v.source ?? "manual", state: info.state });
    if (v.professionNodeId) await ensureProfessionImagesSafe([v.professionNodeId], 1);
    await runBackgroundTickSafe({ moderation: 3, matchJobs: 10, telegram: 50, budgetMs: 25_000 });
  });
  updateTag(PUBLIC_FEED_TAG);
  revalidatePath("/", "layout");
  return { ok: true, data: { ...info, workerId: res.worker_id } };
}

async function currentVacancyPhoto(supabase: Awaited<ReturnType<typeof createClient>>, vacancyId: string): Promise<string | null> {
  const { data } = await supabase.from("vacancies").select("photo_path").eq("id", vacancyId).maybeSingle();
  return data?.photo_path ?? null;
}

/**
 * Yuklangan ish joyi surati darhol serverda tekshiriladi va qayta kodlanadi (F-06); qoralamaga faqat tekshirilgan
 * yo'l (<uid>/v-<sha256>.webp) yoziladi — ko'rinadigan rasm ham, saqlanadigan rasm ham shu.
 */
export async function verifyVacancyPhoto(input: unknown): Promise<ActionResult<{ path: string }>> {
  const parsed = z.object({ path: z.string().max(200) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "photo_invalid" };
  const session = await getSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  if (session.profile.is_blocked) return { ok: false, error: "blocked" };
  if (!(await allowRate(`photo:${session.userId}`, 30, 3600))) return { ok: false, error: "rate_limited" };
  const res = await finalizeVacancyPhoto(session.userId, parsed.data.path);
  return res.ok ? { ok: true, data: { path: res.path } } : { ok: false, error: res.error };
}

/**
 * Ish beruvchi e'lonini saqlash va joylash (`save_simple_vacancy`). clientRef bir xil bo'lsa — o'sha e'lon yangilanadi
 * (ikki marta bosish yoki tarmoqda qayta yuborish ikkinchi e'lon yaratmaydi). So'ng majburiy moderatsiya va
 * ish beruvchi darvozasi (birinchi vakansiya admin tasdig'idan keyin chiqadi).
 */
export async function publishVacancyListing(input: unknown): Promise<ActionResult<ListingStateInfo & { vacancyId: string; slug: string }>> {
  const parsed = vacancyListingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const session = await getSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  if (session.profile.is_blocked) return { ok: false, error: "blocked" };
  if (!(await allowRate(`publish:${session.userId}`, 20, 3600))) return { ok: false, error: "rate_limited" };
  const v = parsed.data;
  const supabase = await createClient();
  let photoPath = v.photoPath ?? null;
  if (photoPath) {
    const photo = await finalizeVacancyPhoto(session.userId, photoPath);
    if (photo.ok) photoPath = photo.path;
    // e'londagi mavjud rasm (boshqa a'zo yuklagan yoki eski fayl) o'zgarmasa — tahrir to'xtamaydi, rasm joyida qoladi
    else if (!v.vacancyId || photoPath !== (await currentVacancyPhoto(supabase, v.vacancyId))) return { ok: false, error: photo.error };
  }
  const { data, error } = await supabase.rpc("save_simple_vacancy", {
    p: {
      vacancy_id: v.vacancyId,
      client_ref: v.clientRef,
      profession_node_id: v.professionNodeId,
      custom_profession: v.customProfession?.text ?? null,
      category_id: v.customProfession?.categoryId ?? null,
      title: v.title,
      region_id: v.regionId,
      district_id: v.districtId,
      remote: v.remote,
      employer_type: v.employerType,
      org_name: v.orgName,
      contact_phone: v.phone,
      show_phone: v.showPhone,
      description: v.description,
      salary_negotiable: v.negotiable,
      salary_from: v.salaryFrom,
      salary_to: v.salaryTo,
      salary_type: v.salaryType ?? null,
      schedule: v.schedule,
      experience_min_months: v.experienceMonths,
      photo_path: photoPath,
    },
  });
  if (error || !data) return { ok: false, error: errorCode(error) };
  const res = data as { vacancy_id: string; slug: string; state: string };
  // jinsi, yosh chegarasi, ish vaqti (ega, 2026-11-24): save_simple_vacancy bu maydonlarni yozmaydi — egasining o'z RLS huquqi
  // bilan (can_edit_vacancy). Moderatsiya triggeri bu ustunlarga qaramaydi (holat o'zgarmaydi). Xato — e'lon baribir saqlangan.
  const req: { gender?: "male" | "female" | null; age_min?: number | null; age_max?: number | null; work_time_from?: string | null; work_time_to?: string | null } = {};
  if (v.gender !== undefined) req.gender = v.gender;
  if (v.ageMin !== undefined) req.age_min = v.ageMin;
  if (v.ageMax !== undefined) req.age_max = v.ageMax;
  if (v.workTimeFrom !== undefined) req.work_time_from = v.workTimeFrom;
  if (v.workTimeTo !== undefined) req.work_time_to = v.workTimeTo;
  if (Object.keys(req).length) {
    const { error: reqError } = await supabase.from("vacancies").update(req).eq("id", res.vacancy_id);
    if (reqError) console.error("[publish] requirements", reqError.code, reqError.message);
  }
  // tekshirish sahifasida tanlangan AI rasm — e'longa (kanal posti undan keyin, rasm bilan chiqadi)
  if (v.imageDraft) await attachDraftImage("vacancy", v.imageDraft, res.vacancy_id, session.userId);
  // 0083: rozilik matni — "raqamim e'londa va Telegram kanalda ko'rinsin"; kanal posti raqamni faqat shu vaqt yozilgan
  // bo'lsa ko'rsatadi (eski roziliklarda kanal yo'q edi). Egasining o'z RLS huquqi; 0083 qo'llanmagan bo'lsa — xato
  // e'tiborsiz, e'lon kanalga raqamsiz chiqadi. Kanalga yuborish (after → tick) bundan keyin.
  await supabase.from("vacancy_contacts").update({ channel_phone_at: v.showPhone ? new Date().toISOString() : null }).eq("vacancy_id", res.vacancy_id);
  const info = await settle("vacancy", res.vacancy_id, res.state);
  if (await blockedNow(session.userId)) {
    revalidatePath("/", "layout");
    return { ok: false, error: "blocked" };
  }
  after(async () => {
    if (info.state === "active" || info.state === "listed") await postListingNow("vacancy", res.vacancy_id);
    await trackServer("post_publish", session.userId, { entity: "vacancy", source: v.source ?? "manual", state: info.state });
    if (v.professionNodeId) await ensureProfessionImagesSafe([v.professionNodeId], 1);
    await runBackgroundTickSafe({ moderation: 3, matchJobs: 10, telegram: 50, budgetMs: 25_000 });
  });
  updateTag(PUBLIC_FEED_TAG);
  revalidatePath("/", "layout");
  return { ok: true, data: { ...info, vacancyId: res.vacancy_id, slug: res.slug } };
}

/** "Qayta ko'rib chiqishni so'rash" — xato rad etilgan e'lon moderator navbatiga */
export async function requestAppeal(input: unknown): Promise<ActionResult<ListingStateInfo>> {
  const parsed = z.object({ entity: z.enum(["vacancy", "worker"]), id: z.uuid(), note: z.string().max(500).optional() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const session = await getSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_moderation_appeal", { p_entity: parsed.data.entity, p_id: parsed.data.id, p_note: parsed.data.note ?? undefined });
  if (error) return { ok: false, error: errorCode(error) };
  const { data } = await supabase.rpc("my_listing_state", { p_entity: parsed.data.entity, p_id: parsed.data.id });
  revalidatePath("/cabinet");
  return { ok: true, data: toListingStateInfo(data) };
}

/**
 * 0104 · «Hali ish qidiryapsizmi?» javobi («E'lonlarim»dagi karta). "looking" — e'lonlar turadi; "found" — barcha ochiq
 * ishchi e'lonlari yopiladi (keyin qayta yoqish mumkin). Telegram tugmasi — webhook orqali shu baza funksiyasiga.
 */
export async function answerStillLooking(input: unknown): Promise<ActionResult<{ closed: number; open: number }>> {
  const parsed = z.object({ answer: z.enum(["looking", "found"]) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const session = await getSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("answer_still_looking", { p_answer: parsed.data.answer });
  if (error) return { ok: false, error: errorCode(error) };
  const r = (data ?? {}) as { closed?: number; open?: number };
  const closed = Number(r.closed ?? 0);
  if (parsed.data.answer === "found" && closed > 0) {
    after(async () => {
      await trackServer("outcome_found_job", session.userId);
      await trackServer("outcome_report", session.userId, { kind: "found_job", source: "still_looking" });
    });
    updateTag(PUBLIC_FEED_TAG);
  }
  revalidatePath("/cabinet/elonlar");
  return { ok: true, data: { closed, open: Number(r.open ?? 0) } };
}

/**
 * "Ish topdim": e'lon qidiruvdan olinadi (keyin qayta joylash mumkin). workerId — bir nechta e'londan biri (0086);
 * berilmasa — asosiy e'lon. Faqat o'z e'loni (RLS: profile_id = auth.uid()).
 */
export async function markFoundJob(input?: unknown): Promise<ActionResult> {
  const parsed = z.object({ workerId: z.uuid().optional() }).optional().safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const session = await getSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  const workerId = parsed.data?.workerId ?? session.workerId;
  if (!workerId) return { ok: false, error: "forbidden" };
  const supabase = await createClient();
  const { data: hidden, error } = await supabase
    .from("worker_profiles")
    .update({ status: "not_looking", is_public: false })
    .eq("id", workerId)
    .eq("profile_id", session.userId)
    .select("id");
  if (error) return { ok: false, error: errorCode(error) };
  if (!hidden?.length) return { ok: false, error: "forbidden" };
  after(async () => {
    await trackServer("outcome_found_job", session.userId);
    await trackServer("outcome_report", session.userId, { kind: "found_job" });
  });
  updateTag(PUBLIC_FEED_TAG);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** "Ishchi topdim": vakansiya yopiladi va qidiruvdan chiqadi */
export async function markFoundWorker(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ vacancyId: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const session = await getSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_vacancy_status", { p_vacancy_id: parsed.data.vacancyId, p_status: "closed" });
  if (error) return { ok: false, error: errorCode(error) };
  after(async () => {
    await trackServer("outcome_found_worker", session.userId);
    await trackServer("outcome_report", session.userId, { kind: "found_worker" });
  });
  updateTag(PUBLIC_FEED_TAG);
  revalidatePath("/", "layout");
  return { ok: true };
}
