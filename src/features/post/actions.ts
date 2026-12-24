"use server";

import { after } from "next/server";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { PUBLIC_FEED_TAG } from "@/lib/supabase/public";
import { getSession } from "@/features/auth/session";
import type { ActionResult } from "@/features/auth/actions";
import { errorCode } from "@/lib/utils";
import { allowRate } from "@/lib/rate-limit";
import { trackServer } from "@/features/analytics/server";
import { toListingStateInfo, type ListingStateInfo } from "./types";
import { vacancyListingSchema, workerListingSchema } from "./schema";
import { finalizeVacancyPhoto } from "./photo-finalize";
import { publishVacancyAs, publishWorkerAs } from "./publish-core";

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
  const res = await publishWorkerAs(await createClient(), session.userId, parsed.data, { currentWorkerId: session.workerId });
  if (!res.ok) {
    if (res.error === "blocked") revalidatePath("/", "layout");
    return res;
  }
  updateTag(PUBLIC_FEED_TAG);
  revalidatePath("/", "layout");
  return res;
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
 * ish beruvchi darvozasi (birinchi vakansiya admin tasdig'idan keyin chiqadi). Asosiy ish — publish-core (bot ham shundan).
 */
export async function publishVacancyListing(input: unknown): Promise<ActionResult<ListingStateInfo & { vacancyId: string; slug: string }>> {
  const parsed = vacancyListingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const session = await getSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  if (session.profile.is_blocked) return { ok: false, error: "blocked" };
  if (!(await allowRate(`publish:${session.userId}`, 20, 3600))) return { ok: false, error: "rate_limited" };
  const res = await publishVacancyAs(await createClient(), session.userId, parsed.data);
  updateTag(PUBLIC_FEED_TAG);
  revalidatePath("/", "layout");
  return res;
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
