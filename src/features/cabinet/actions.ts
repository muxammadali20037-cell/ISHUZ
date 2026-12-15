"use server";

import { revalidatePath, updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import type { ActionResult } from "@/features/auth/actions";
import { getSession } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PUBLIC_FEED_TAG } from "@/lib/supabase/public";
import { errorCode } from "@/lib/utils";
import { syncListingChannelPosts } from "@/features/telegram-channel/autopost";

/*
 * «E'lonlarim» kartasidagi «⋮» menyu amallari (ega, 2026-12-14: «Tahrirlash · To'xtatish · Qayta faollashtirish · O'chirish»;
 * «barcha amallar real backend va ma'lumotlar bazasi bilan bog'lansin, faqat frontendda holatni almashtirib qo'yma»).
 * Har amaldan keyin holat bazadan qayta o'qiladi — sahifa haqiqiy holatni ko'rsatadi.
 *   vakansiya — set_vacancy_status / publish_vacancy (to'lov va moderatsiya qoidalari o'sha yerda);
 *   ishchi e'loni — is_public + paused_at (0108); qayta faollashtirishda moderatsiya, raqam va to'lov triggerlari ishlaydi;
 *   usta e'loni — faol ↔ yashirin (0076 egasi qo'riqchisi);
 *   o'chirish — delete_my_listing (0108): yashiriladi, bazada qoladi.
 */
const input = z.object({ kind: z.enum(["vacancy", "worker", "master"]), id: z.uuid() });
export type ListingKind = z.infer<typeof input>["kind"];
/** amaldan keyingi holat: Faol'ga chiqdimi yoki nima kutmoqda (sahifa toast va yo'naltirish uchun) */
export type ListingActionState = "active" | "paused" | "review" | "payment_required" | "phone_required" | "deleted";

/** sahifalar keshi + kanaldagi post tugmasi (yopildi — «boshqa …», qayta chiqdi — «Bog'lanish»; ega, 2026-12-15) */
function revalidate(kind: ListingKind, id: string) {
  after(() => syncListingChannelPosts(kind, id).then(() => undefined));
  updateTag(PUBLIC_FEED_TAG);
  revalidatePath("/cabinet/elonlar");
  revalidatePath("/employer/vacancies");
  revalidatePath("/ustalar", "layout");
  revalidatePath("/", "layout");
}

async function ctx() {
  const session = await getSession();
  if (!session) return null;
  if (session.profile.is_blocked) return null;
  return { session, supabase: await createClient() };
}

export async function pauseListing(raw: unknown): Promise<ActionResult<{ state: ListingActionState }>> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "validation" };
  const c = await ctx();
  if (!c) return { ok: false, error: "not_authenticated" };
  const { kind, id } = parsed.data;
  if (kind === "vacancy") {
    const { error } = await c.supabase.rpc("set_vacancy_status", { p_vacancy_id: id, p_status: "paused" });
    if (error) return { ok: false, error: errorCode(error) };
    const { data } = await c.supabase.from("vacancies").select("status").eq("id", id).maybeSingle();
    if (data?.status !== "paused") return { ok: false, error: "invalid_status" };
  } else if (kind === "worker") {
    const { data, error } = await c.supabase
      .from("worker_profiles")
      .update({ is_public: false, paused_at: new Date().toISOString() })
      .eq("id", id)
      .eq("profile_id", c.session.userId)
      .eq("is_public", true)
      .select("id");
    if (error) return { ok: false, error: errorCode(error) };
    if (!data?.length) return { ok: false, error: "invalid_status" };
  } else {
    const { data, error } = await c.supabase.from("master_listings").update({ status: "hidden" }).eq("id", id).eq("status", "active").select("id");
    if (error) return { ok: false, error: errorCode(error) };
    if (!data?.length) return { ok: false, error: "invalid_status" };
  }
  revalidate(kind, id);
  return { ok: true, data: { state: "paused" } };
}

export async function resumeListing(raw: unknown): Promise<ActionResult<{ state: ListingActionState }>> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "validation" };
  const c = await ctx();
  if (!c) return { ok: false, error: "not_authenticated" };
  const { kind, id } = parsed.data;
  let state: ListingActionState = "active";
  if (kind === "vacancy") {
    // to'xtatilgan vakansiya — joylash qoidalari bilan qayta chiqadi (to'lov kerak bo'lsa — to'lov oynasi)
    const { data, error } = await c.supabase.rpc("publish_vacancy", { p_vacancy_id: id });
    if (error) return { ok: false, error: errorCode(error) };
    state = data === "active" ? "active" : "review";
  } else if (kind === "worker") {
    const { error } = await c.supabase
      .from("worker_profiles")
      .update({ paused_at: null, is_public: true, publish_requested: true, status: "active" })
      .eq("id", id)
      .eq("profile_id", c.session.userId);
    if (error) return { ok: false, error: errorCode(error) };
    // «Ishga joylashdim» (not_looking) arxividan qayta joylash ham shu yo'l. Moderatsiya, raqam yoki to'lov qoidasi e'lonni hali chiqarmagan bo'lishi mumkin — haqiqiy holat
    const [{ data: row }, { data: info }] = await Promise.all([
      c.supabase.from("worker_profiles").select("is_public").eq("id", id).maybeSingle(),
      c.supabase.rpc("my_listing_state", { p_entity: "worker", p_id: id }),
    ]);
    const st = (info as { state?: string } | null)?.state;
    state = row?.is_public ? "active" : st === "phone_required" ? "phone_required" : st === "payment_required" ? "payment_required" : "review";
  } else {
    const { data, error } = await c.supabase.from("master_listings").update({ status: "active" }).eq("id", id).eq("status", "hidden").select("status");
    if (error) return { ok: false, error: errorCode(error) };
    if (!data?.length) return { ok: false, error: "invalid_status" };
  }
  revalidate(kind, id);
  return { ok: true, data: { state } };
}

export async function deleteListing(raw: unknown): Promise<ActionResult<{ state: ListingActionState }>> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "validation" };
  const c = await ctx();
  if (!c) return { ok: false, error: "not_authenticated" };
  const { error } = await c.supabase.rpc("delete_my_listing", { p_kind: parsed.data.kind, p_id: parsed.data.id });
  if (error) return { ok: false, error: error.code === "P0002" || error.code === "42501" ? "forbidden" : errorCode(error) };
  revalidate(parsed.data.kind, parsed.data.id);
  return { ok: true, data: { state: "deleted" } };
}
