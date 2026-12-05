import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { readAll } from "@/lib/supabase/read-all";
import { SOURCE_EVENTS, aggregateSources, type SourceEventRow, type SourceRow } from "./sources";

/** O'qiladigan hodisalar chegarasi (oshsa — "kamida" deb ko'rsatiladi) */
const SOURCE_ROWS = 50_000;

/**
 * Admin paneli uchun: sahifa `analytics.view` ruxsatini tekshirgandan keyin chaqiriladi (analytics_events'ni faqat
 * service role o'qiydi). Faqat sonlar — shaxsiy ma'lumot chiqmaydi.
 */
export async function getSourceStats(from: Date, to: Date): Promise<{ rows: SourceRow[]; capped: boolean; error: string | null }> {
  try {
    const admin = createAdminClient();
    const { rows, capped } = await readAll<SourceEventRow>(
      "analytics_events(sources)",
      (a, b) =>
        admin
          .from("analytics_events")
          .select("name, props, profile_id, anon_id")
          .in("name", [...SOURCE_EVENTS])
          .gte("created_at", from.toISOString())
          .lt("created_at", to.toISOString())
          .order("id")
          .range(a, b),
      SOURCE_ROWS,
    );
    return { rows: aggregateSources(rows), capped, error: null };
  } catch (e) {
    return { rows: [], capped: false, error: e instanceof Error ? e.message : String(e) };
  }
}
