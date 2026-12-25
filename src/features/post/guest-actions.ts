"use server";

import { revalidatePath, updateTag } from "next/cache";
import { headers } from "next/headers";
import { PUBLIC_FEED_TAG } from "@/lib/supabase/public";
import { createAdminClient } from "@/lib/supabase/admin";
import { allowRate } from "@/lib/rate-limit";
import { clientIp, ipBucket, subjectHash } from "@/lib/security/request";
import type { ActionResult } from "@/features/auth/actions";
import { vacancyListingSchema, workerListingSchema } from "./schema";
import { publishVacancyAs, publishWorkerAs } from "./publish-core";
import { runAsGuest } from "./guest-owner";
import { createBotPostLink, type SitePostPayload } from "./bot-handoff";
import type { ListingStateInfo } from "./types";

/**
 * Kirmasdan joylash (ega, 2026-12-25): «O'zim haqimda e'lon» va vakansiya formasidagi «Joylash» mehmon uchun ham ishlaydi —
 * e'lon mehmon hisobi nomidan joylanadi (guest-owner.ts), moderatsiya va kanal odatdagidek. Kirgan foydalanuvchi —
 * odatdagi publishWorkerListing / publishVacancyListing.
 */
export async function guestPublishWorker(input: unknown): Promise<ActionResult<ListingStateInfo & { workerId: string; guest: true }>> {
  const parsed = workerListingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.some((i) => i.path[0] === "listingPhone") ? "phone_required" : "validation" };
  // mehmonda AI rasm qoralamasi va o'z e'lonini tahrirlash yo'q — har safar yangi e'lon
  const v = { ...parsed.data, imageDraft: null, workerId: null, newListing: true };
  const res = await runAsGuest({ firstName: v.firstName, lastName: v.lastName }, (db, ownerId) => publishWorkerAs(db, ownerId, v, { source: "guest" }));
  if (!res.ok || !res.data) return res.ok ? { ok: false, error: "generic" } : res;
  updateTag(PUBLIC_FEED_TAG);
  revalidatePath("/", "layout");
  return { ok: true, data: { ...res.data, guest: true } };
}

export async function guestPublishVacancy(input: unknown): Promise<ActionResult<ListingStateInfo & { vacancyId: string; slug: string; guest: true }>> {
  const parsed = vacancyListingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  // mehmonda surat yuklash yo'q (surat yo'li egasining papkasiga bog'langan); rad etilgandan keyin qayta yuborishda —
  // o'sha clientRef bilan shu mehmonning o'sha e'loni yangilanadi
  const v = { ...parsed.data, imageDraft: null, photoPath: null };
  const res = await runAsGuest({ firstName: null, lastName: null }, (db, ownerId) => publishVacancyAs(db, ownerId, v, "guest"));
  if (!res.ok || !res.data) return res.ok ? { ok: false, error: "generic" } : res;
  updateTag(PUBLIC_FEED_TAG);
  revalidatePath("/", "layout");
  return { ok: true, data: { ...res.data, guest: true } };
}

/** «Telegram bot orqali joylash»: to'ldirilgan e'lon botga havola bilan o'tadi (IP bo'yicha soatiga 20 ta) */
export async function botPostLink(kind: unknown, input: unknown): Promise<ActionResult<{ url: string }>> {
  let payload: SitePostPayload;
  if (kind === "worker") {
    const p = workerListingSchema.safeParse(input);
    if (!p.success) return { ok: false, error: p.error.issues.some((i) => i.path[0] === "listingPhone") ? "phone_required" : "validation" };
    payload = { kind: "worker", input: p.data };
  } else if (kind === "vacancy") {
    const p = vacancyListingSchema.safeParse(input);
    if (!p.success) return { ok: false, error: "validation" };
    payload = { kind: "vacancy", input: p.data };
  } else {
    return { ok: false, error: "validation" };
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return { ok: false, error: "generic" };
  if (!(await allowRate(`bot_post_link:${subjectHash("ip", ipBucket(clientIp(await headers())))}`, 20, 3600))) return { ok: false, error: "rate_limited" };
  const url = await createBotPostLink(createAdminClient(), payload);
  return url ? { ok: true, data: { url } } : { ok: false, error: "generic" };
}
