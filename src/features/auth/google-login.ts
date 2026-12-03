import "server-only";

import { unstable_cache } from "next/cache";
import { publicEnv } from "@/lib/env-public";

/**
 * Google orqali kirish yoqilganmi: Supabase → Authentication → Providers → Google yoqilgan bo'lsa (Client ID va Secret
 * kiritilgan). Kod alohida sozlamasiz: ega Supabase'da yoqishi bilan (5 daqiqagacha) tugma chiqadi, o'chirsa — yo'qoladi.
 * Supabase javob bermasa — tugma ko'rsatilmaydi (Telegram va telefon orqali kirish ishlayveradi).
 */
/** Shu nusxada oxirgi muvaffaqiyatli javob: Supabase bir lahza javob bermasa (fon yangilanishi), tugma o'chib qolmasin */
let lastKnown: boolean | null = null;

const googleEnabledCached = unstable_cache(
  async (): Promise<boolean> => {
    try {
      const res = await fetch(`${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
        headers: { apikey: publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY },
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) throw new Error(`auth_settings:${res.status}`);
      const json = (await res.json()) as { external?: Record<string, unknown> };
      lastKnown = json.external?.google === true;
      return lastKnown;
    } catch (error) {
      // vaqtinchalik uzilish (prod 2026-12-02: 3 s timeout) — oxirgi ma'lum qiymat; u ham yo'q bo'lsa xato keshlanmaydi,
      // keyingi so'rovda qayta tekshiriladi
      if (lastKnown !== null) return lastKnown;
      throw error;
    }
  },
  ["auth-google-enabled-v1"],
  { revalidate: 300 },
);

export async function googleLoginEnabled(): Promise<boolean> {
  try {
    return await googleEnabledCached();
  } catch (error) {
    console.warn("[auth] google settings", error instanceof Error ? error.message : error);
    return false;
  }
}
