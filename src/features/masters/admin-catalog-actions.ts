"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { REFERENCE_TAG } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { errorCode } from "@/lib/utils";
import { latinToCyrillic } from "@/lib/i18n/translit";
import type { ActionResult } from "@/features/auth/actions";
import { logAdmin, requirePerm, snapshot } from "@/features/admin/actions/guard";
import { MASTERS_TAG } from "./queries";

/*
 * Xizmatlar katalogi boshqaruvi (0111; ega, 2026-12-17: "admin: kategoriyalar, xizmatlar, AI xatosini tuzatish").
 * Huquq: categories.manage (RLS ham tekshiradi). Har yozuvdan keyin audit (admin_log) va ochiq kesh yangilanadi.
 */

const id = z.string().uuid();
const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{2,40}$/);
const nameField = (max: number) => z.string().trim().min(2).max(max);
const synonyms = z
  .array(z.string())
  .transform((xs) => [...new Set(xs.map((s) => s.replace(/\s+/g, " ").trim().toLowerCase()).filter((s) => s.length >= 2 && s.length <= 60))].slice(0, 60));

const serviceSchema = z.object({
  id: id.nullable(),
  category_id: id,
  slug,
  name_uz: nameField(40),
  name_ru: nameField(40),
  name_en: nameField(40),
  name_oz: z.string().trim().max(40),
  synonyms,
  frequency: z.enum(["daily", "weekly", "monthly", "few_per_year", "once", "on_demand"]),
  licensed: z.boolean(),
  sort_order: z.number().int().min(0).max(10000),
  is_active: z.boolean(),
});

const categorySchema = z.object({
  id: id.nullable(),
  group_id: id.nullable(),
  slug,
  name_uz: nameField(80),
  name_ru: nameField(80),
  name_en: nameField(80),
  name_oz: z.string().trim().max(80),
  icon: z.string().trim().regex(/^[a-z0-9-]{2,40}$/),
  licensed: z.boolean(),
  sort_order: z.number().int().min(0).max(10000),
  is_active: z.boolean(),
});

const groupSchema = z.object({
  id: id.nullable(),
  slug,
  name_uz: nameField(80),
  name_ru: nameField(80),
  name_en: nameField(80),
  name_oz: z.string().trim().max(80),
  icon: z.string().trim().regex(/^[a-z0-9-]{2,40}$/),
  sort_order: z.number().int().min(0).max(10000),
  is_active: z.boolean(),
});

function revalidateCatalog() {
  updateTag(REFERENCE_TAG);
  updateTag(MASTERS_TAG);
  revalidatePath("/admin/xizmatlar");
  revalidatePath("/ustalar", "layout");
}

/** kirillcha nom bo'sh qoldirilsa — lotinchadan */
const withOz = <T extends { name_uz: string; name_oz: string }>(v: T): T => ({ ...v, name_oz: v.name_oz || latinToCyrillic(v.name_uz) });

export async function saveMasterService(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const guard = await requirePerm("categories.manage");
  if (!guard.ok) return guard;
  const supabase = await createClient();
  const { id: rowId, ...values } = withOz(parsed.data);
  if (values.name_oz.length > 40) return { ok: false, error: "validation" };
  const before = rowId ? (await supabase.from("master_services").select("*").eq("id", rowId).maybeSingle()).data : null;
  const q = rowId
    ? supabase.from("master_services").update(values).eq("id", rowId).select("*").single()
    : supabase.from("master_services").insert(values).select("*").single();
  const { data, error } = await q;
  if (error) return { ok: false, error: error.code === "23505" ? "duplicate" : errorCode(error) };
  await logAdmin(supabase, rowId ? "master_service.update" : "master_service.create", "master_service", data.id, snapshot(before), snapshot(data));
  revalidateCatalog();
  return { ok: true, data: { id: data.id } };
}

export async function deleteMasterService(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ id }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const guard = await requirePerm("categories.manage");
  if (!guard.ok) return guard;
  const supabase = await createClient();
  const { data: before } = await supabase.from("master_services").select("*").eq("id", parsed.data.id).maybeSingle();
  // e'lonlardagi xizmat nomlari matn sifatida saqlangan — o'chirish ularni buzmaydi
  const { error } = await supabase.from("master_services").delete().eq("id", parsed.data.id);
  if (error) return { ok: false, error: errorCode(error) };
  await logAdmin(supabase, "master_service.delete", "master_service", parsed.data.id, snapshot(before), null);
  revalidateCatalog();
  return { ok: true };
}

export async function saveMasterCategory(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const guard = await requirePerm("categories.manage");
  if (!guard.ok) return guard;
  const supabase = await createClient();
  const { id: rowId, ...values } = withOz(parsed.data);
  const before = rowId ? (await supabase.from("master_categories").select("*").eq("id", rowId).maybeSingle()).data : null;
  const q = rowId
    ? supabase.from("master_categories").update(values).eq("id", rowId).select("*").single()
    : supabase.from("master_categories").insert(values).select("*").single();
  const { data, error } = await q;
  if (error) return { ok: false, error: error.code === "23505" ? "duplicate" : errorCode(error) };
  await logAdmin(supabase, rowId ? "master_category.update" : "master_category.create", "master_category", data.id, snapshot(before), snapshot(data));
  revalidateCatalog();
  return { ok: true, data: { id: data.id } };
}

export async function saveMasterGroup(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = groupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const guard = await requirePerm("categories.manage");
  if (!guard.ok) return guard;
  const supabase = await createClient();
  const { id: rowId, ...values } = withOz(parsed.data);
  const before = rowId ? (await supabase.from("master_groups").select("*").eq("id", rowId).maybeSingle()).data : null;
  const q = rowId
    ? supabase.from("master_groups").update(values).eq("id", rowId).select("*").single()
    : supabase.from("master_groups").insert(values).select("*").single();
  const { data, error } = await q;
  if (error) return { ok: false, error: error.code === "23505" ? "duplicate" : errorCode(error) };
  await logAdmin(supabase, rowId ? "master_group.update" : "master_group.create", "master_group", data.id, snapshot(before), snapshot(data));
  revalidateCatalog();
  return { ok: true, data: { id: data.id } };
}

/** AI (yoki lug'at) noto'g'ri tushungan so'rov: to'g'ri xizmat/tur belgilanadi, so'rov xizmat sinonimlariga qo'shiladi */
export async function correctMasterSearch(input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({ logId: z.number().int().positive(), categoryId: id.nullable(), serviceId: id.nullable() })
    .refine((v) => v.categoryId || v.serviceId)
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const guard = await requirePerm("categories.manage");
  if (!guard.ok) return guard;
  const supabase = await createClient();
  const { error } = await supabase.rpc("master_search_log_correct", {
    p_log: parsed.data.logId,
    p_category: parsed.data.categoryId ?? undefined,
    p_service: parsed.data.serviceId ?? undefined,
  });
  if (error) return { ok: false, error: errorCode(error) };
  await logAdmin(supabase, "master_search.correct", "master_search_log", String(parsed.data.logId), null, {
    category_id: parsed.data.categoryId,
    service_id: parsed.data.serviceId,
  });
  revalidateCatalog();
  revalidatePath("/admin/xizmatlar/qidiruv");
  return { ok: true };
}
