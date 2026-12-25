import "server-only";

import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { publicEnv } from "@/lib/env";
import type { createAdminClient } from "@/lib/supabase/admin";
import { ensureLoginEmail } from "@/features/auth/telegram-session";

type Admin = ReturnType<typeof createAdminClient>;
export type UserDb = SupabaseClient<Database>;

/**
 * Bot nomidan, lekin FOYDALANUVCHINING O'Z huquqi bilan yozish (2026-12-24, bot orqali e'lon berish): saytdagi e'lon berish
 * funksiyalari (`save_simple_vacancy`, usta e'loni) `auth.uid()` va RLS bilan ishlaydi — service role bilan chaqirilsa ular
 * kimning e'loni ekanini bilmaydi. Shuning uchun shu Telegram hisobiga bog'langan profil uchun qisqa sessiya ochiladi
 * (magic-link token_hash → verifyOtp; cookie'siz, xotirada), ish tugagach o'sha sessiya bekor qilinadi.
 * Profil faqat serverda aniqlanadi (telegram_user_id → profile_id), mijozdan kelgan id ishlatilmaydi.
 * Saytdagi mehmon e'loni ham shundan (2026-12-25, guest-owner.ts): mehmon hisobining texnik manzili bor — `tgId` kerak emas.
 */
export async function withUserClient<T>(admin: Admin, profileId: string, tgId: number | undefined, fn: (db: UserDb) => Promise<T>): Promise<T> {
  const email = await ensureLoginEmail(admin, profileId, tgId);
  const db = createSupabaseClient<Database>(publicEnv.NEXT_PUBLIC_SUPABASE_URL, publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  let token: string | null = null;
  for (let attempt = 1; ; attempt++) {
    const { data: link, error: linkErr } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (linkErr || !link.properties?.hashed_token) throw new Error(`generateLink: ${linkErr?.message ?? "no token"}`);
    const { data, error } = await db.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "magiclink" });
    if (!error && data.session) {
      token = data.session.access_token;
      break;
    }
    // bir vaqtda saytda ham kirish bo'lsa, eski havola bekor bo'ladi — bir marta yangisi bilan
    if (attempt >= 2 || !/invalid or has expired/i.test(error?.message ?? "")) throw new Error(`verifyOtp: ${error?.message ?? "no session"}`);
  }
  try {
    return await fn(db);
  } finally {
    // faqat shu qisqa sessiya bekor qilinadi (foydalanuvchining sayt va ilovadagi sessiyalari qoladi)
    await admin.auth.admin.signOut(token, "local").catch(() => null);
  }
}
