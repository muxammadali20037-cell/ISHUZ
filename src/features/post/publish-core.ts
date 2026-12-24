import "server-only";

import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { ActionResult } from "@/features/auth/actions";
import { errorCode } from "@/lib/utils";
import { ensureProfessionImagesSafe } from "@/lib/profession-images/server";
import { moderateNow } from "@/features/moderation/service";
import { runBackgroundTickSafe } from "@/features/notifications/tick";
import { postListingNow } from "@/features/telegram-channel/autopost";
import { trackServer } from "@/features/analytics/server";
import { attachDraftImage } from "@/features/listing-image/server";
import { toListingStateInfo, type ListingStateInfo } from "./types";
import type { VacancyListingInput } from "./schema";
import { finalizeVacancyPhoto } from "./photo-finalize";

/** foydalanuvchining o'z huquqi bilan ishlaydigan mijoz: saytda — cookie sessiyasi, botda — bot/user-client */
type Db = SupabaseClient<Database>;

/**
 * Joylashdan keyin: tekshiruv kutilayotgan bo'lsa — darhol (vaqt cheklangan) moderatsiya, so'ng haqiqiy holat.
 * Ulgurmasa e'lon "tekshiruvda" qoladi va fon navbati davom ettiradi.
 */
async function settleWith(db: Db, id: string, state: string): Promise<ListingStateInfo> {
  if (state === "moderation_pending" && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    await moderateNow("vacancy", id, 12_000).catch(() => null);
  }
  const { data } = await db.rpc("my_listing_state", { p_entity: "vacancy", p_id: id });
  return data ? toListingStateInfo(data) : toListingStateInfo({ state });
}

async function currentVacancyPhoto(db: Db, vacancyId: string): Promise<string | null> {
  const { data } = await db.from("vacancies").select("photo_path").eq("id", vacancyId).maybeSingle();
  return data?.photo_path ?? null;
}

/**
 * Vakansiyani joylash — saytdagi «E'lon berish» (server amali) va Telegram bot uchun umumiy (2026-12-24: ega — bot orqali ham
 * e'lon berish). Tekshirilgan kirish (vacancyListingSchema), egasining o'z huquqi (`db` — uning sessiyasi) va avvalgi tartib:
 * `save_simple_vacancy` → talablar → AI rasm → kanal roziligi → moderatsiya → kanal/statistika/fon (after).
 * Kesh yangilash — chaqiruvchida (server amalida `updateTag`, botda `revalidateTag`).
 */
export async function publishVacancyAs(
  db: Db,
  userId: string,
  v: VacancyListingInput,
  /** statistikada qayerdan joylangani (bot: "telegram_bot"); berilmasa — formadagi manba */
  source?: string,
): Promise<ActionResult<ListingStateInfo & { vacancyId: string; slug: string }>> {
  let photoPath = v.photoPath ?? null;
  if (photoPath) {
    const photo = await finalizeVacancyPhoto(userId, photoPath);
    if (photo.ok) photoPath = photo.path;
    // e'londagi mavjud rasm (boshqa a'zo yuklagan yoki eski fayl) o'zgarmasa — tahrir to'xtamaydi, rasm joyida qoladi
    else if (!v.vacancyId || photoPath !== (await currentVacancyPhoto(db, v.vacancyId))) return { ok: false, error: photo.error };
  }
  const { data, error } = await db.rpc("save_simple_vacancy", {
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
    const { error: reqError } = await db.from("vacancies").update(req).eq("id", res.vacancy_id);
    if (reqError) console.error("[publish] requirements", reqError.code, reqError.message);
  }
  // tekshirish sahifasida tanlangan AI rasm — e'longa (kanal posti undan keyin, rasm bilan chiqadi)
  if (v.imageDraft) await attachDraftImage("vacancy", v.imageDraft, res.vacancy_id, userId);
  // 0083: rozilik matni — "raqamim e'londa va Telegram kanalda ko'rinsin"; kanal posti raqamni faqat shu vaqt yozilgan
  // bo'lsa ko'rsatadi (eski roziliklarda kanal yo'q edi). Egasining o'z RLS huquqi; 0083 qo'llanmagan bo'lsa — xato
  // e'tiborsiz, e'lon kanalga raqamsiz chiqadi. Kanalga yuborish (after → tick) bundan keyin.
  await db.from("vacancy_contacts").update({ channel_phone_at: v.showPhone ? new Date().toISOString() : null }).eq("vacancy_id", res.vacancy_id);
  const info = await settleWith(db, res.vacancy_id, res.state);
  // moderatsiya muallifni bloklagan bo'lsa (og'ir qoidabuzarlik) — joylash "bloklangan" bilan tugaydi
  const { data: prof } = await db.from("profiles").select("is_blocked").eq("id", userId).maybeSingle();
  if (prof?.is_blocked) return { ok: false, error: "blocked" };
  after(async () => {
    if (info.state === "active" || info.state === "listed") await postListingNow("vacancy", res.vacancy_id);
    await trackServer("post_publish", userId, { entity: "vacancy", source: source ?? v.source ?? "manual", state: info.state });
    if (v.professionNodeId) await ensureProfessionImagesSafe([v.professionNodeId], 1);
    await runBackgroundTickSafe({ moderation: 3, matchJobs: 10, telegram: 50, budgetMs: 25_000 });
  });
  return { ok: true, data: { ...info, vacancyId: res.vacancy_id, slug: res.slug } };
}
