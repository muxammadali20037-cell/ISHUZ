"use server";

import { z } from "zod";
import { createPublicClient } from "@/lib/supabase/public";
import { trackServer } from "@/features/analytics/server";
import { getSession } from "@/features/auth/session";

const idSchema = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);

/**
 * Davlat bazasidagi vakansiyaning aloqa raqami — foydalanuvchi «Bog'lanish»ni bosganda (0117). Faqat faol vakansiya; raqam
 * HTML'da oldindan bo'lmaydi (qidiruv botlari va ommaviy yig'ish uchun emas). Raqam yo'q — bo'sh ro'yxat.
 */
export async function govPhones(id: number): Promise<string[]> {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return [];
  const { data, error } = await createPublicClient().rpc("gov_vacancy_phones_public", { p_id: parsed.data });
  const phones = !error && Array.isArray(data) ? data.filter((p): p is string => typeof p === "string" && /^\+998\d{9}$/.test(p)).slice(0, 3) : [];
  const session = await getSession().catch(() => null);
  void trackServer("gov_phone_reveal", session?.userId ?? null, { found: phones.length > 0 });
  return phones;
}
