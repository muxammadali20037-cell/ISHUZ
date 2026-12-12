import "server-only";

import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanProps, isAnalyticsEvent } from "./events";
import { SOURCE_COOKIE, decodeTouch, touchProps } from "./source";

/**
 * Trafik manbasi bilan belgilanadigan konversiyalar. Bular faqat Server Action / Route Handler'dan yoziladi — u yerda
 * `cookies()` ni (shu jumladan `after()` ichida ham) o'qish mumkin. Server Component render'idan yoziladigan hodisalar
 * (search_submit, search_error) bu ro'yxatga qo'shilmaydi: u yerda `after()` ichida cookie o'qib bo'lmaydi.
 */
const ATTRIBUTED_EVENTS = new Set(["post_publish", "application_submit", "employer_register"]);

/** `ib_src` cookie'sidagi oxirgi tashqi manba; bo'lmasa — "direct". So'rov konteksti bo'lmasa — bo'sh */
async function attribution(): Promise<Record<string, string>> {
  try {
    const touch = decodeTouch((await cookies()).get(SOURCE_COOKIE)?.value);
    return touch ? touchProps(touch) : { src: "direct" };
  } catch {
    return {};
  }
}

/** Server tomonida hodisa yozish (masalan e'lon joylandi). Xato asosiy ishni to'xtatmaydi. */
export async function trackServer(name: string, profileId: string | null, props?: Record<string, unknown>, anonId?: string | null): Promise<void> {
  if (!isAnalyticsEvent(name) || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  try {
    const merged = ATTRIBUTED_EVENTS.has(name) ? { ...props, ...(await attribution()) } : props;
    await createAdminClient()
      .from("analytics_events")
      .insert({ name, profile_id: profileId, anon_id: anonId && /^[A-Za-z0-9_-]{8,64}$/.test(anonId) ? anonId : null, props: cleanProps(merged) });
  } catch {
    // hodisa ixtiyoriy
  }
}
