"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { errorCode } from "@/lib/utils";
import type { ActionResult } from "@/features/auth/actions";
import { logAdmin, requirePerm } from "./guard";

const schema = z.object({ id: z.string().uuid(), status: z.enum(["new", "read", "done"]) });

/** Taklif / shikoyat holati: yangi → ko'rildi → hal qilindi (yoki qayta ochish). RLS: reports.resolve */
export async function setFeedbackStatus(input: unknown): Promise<ActionResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  const guard = await requirePerm("reports.resolve");
  if (!guard.ok) return guard;
  const supabase = await createClient();
  const { id, status } = parsed.data;
  const handled = status === "new" ? { handled_by: null, handled_at: null } : { handled_by: guard.ctx.session.userId, handled_at: new Date().toISOString() };
  const { data, error } = await supabase.from("feedback").update({ status, ...handled }).eq("id", id).select("id").maybeSingle();
  if (error) return { ok: false, error: errorCode(error) };
  if (!data) return { ok: false, error: "not_found" };
  await logAdmin(supabase, "feedback.status", "feedback", id, null, { status });
  revalidatePath("/admin/feedback");
  revalidatePath("/admin");
  return { ok: true };
}
