import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { createAdminClient } from "@/lib/supabase/admin";
import { changelogEntries, clampItems, dailyDedupeKey, isDailyReportTime, pickDailyItems, tashkentDay } from "./daily-changes";

/** next.config outputFileTracingIncludes orqali funksiyaga qo'shiladi — saytdagi (chiqarilgan) versiya */
async function readChangelog(): Promise<string> {
  return readFile(path.join(process.cwd(), "docs", "CHANGELOG.md"), "utf8");
}

/**
 * Har kuni 21:00 (Toshkent): har bir faol admin'ga (super_admin yoki admin; bloklanmagan) bitta «Bugungi o'zgarishlar»
 * bildirishnomasi — saytda va Telegram botda (bildirishnoma navbati orqali). Takrorlanmaydi (admin + kun kaliti).
 * O'zgarish bo'lmagan kuni ham qisqa xabar boradi — hisobot ishlayotgani ko'rinsin.
 */
export async function sendDailyChanges(
  now = new Date(),
  opts: { force?: boolean; changelog?: string } = {},
): Promise<{ sent: number; items?: number; skipped?: string }> {
  if (!opts.force && !isDailyReportTime(now)) return { sent: 0, skipped: "not_report_time" };
  const admin = createAdminClient();
  const { data: admins, error } = await admin
    .from("admin_users")
    .select("profile_id, role, profiles!admin_users_profile_id_fkey!inner(is_blocked)")
    .eq("is_active", true)
    .eq("profiles.is_blocked", false);
  if (error) throw new Error(`admin_users: ${error.message}`);
  const to = (admins ?? []).filter((a) => a.role === "super_admin" || a.role === "admin").map((a) => a.profile_id);
  if (!to.length) return { sent: 0, skipped: "no_admins" };

  const day = tashkentDay(now);
  const yesterday = tashkentDay(now, -1);
  const { data: existing, error: exErr } = await admin.from("notifications").select("dedupe_key").in("dedupe_key", to.map((p) => dailyDedupeKey(p, day)));
  if (exErr) throw new Error(`notifications(existing): ${exErr.message}`);
  const done = new Set((existing ?? []).map((r) => r.dedupe_key));
  const pending = to.filter((p) => !done.has(dailyDedupeKey(p, day)));
  if (!pending.length) return { sent: 0, skipped: "already_sent" };

  // kechagi hisobotda nima ketgan edi (21:00 dan keyingi kechagi o'zgarishlar bugun qo'shiladi)
  const { data: prev, error: prevErr } = await admin
    .from("notifications")
    .select("payload")
    .in("dedupe_key", to.map((p) => dailyDedupeKey(p, yesterday)))
    .limit(1);
  if (prevErr) throw new Error(`notifications(prev): ${prevErr.message}`);
  const prevItems = (prev?.[0]?.payload as { items?: unknown } | null)?.items;
  const yesterdaySent = Array.isArray(prevItems) ? prevItems.filter((x): x is string => typeof x === "string") : null;

  const md = opts.changelog ?? (await readChangelog());
  const { items, more } = clampItems(pickDailyItems(changelogEntries(md), day, yesterday, yesterdaySent));
  const payload = { kind: "daily_changes", day, items, more };
  let sent = 0;
  for (const p of pending) {
    const { error: insErr } = await admin.from("notifications").insert({ profile_id: p, type: "system", payload, link: "/admin", dedupe_key: dailyDedupeKey(p, day) });
    if (!insErr) sent += 1;
    else if (insErr.code !== "23505") throw new Error(`notifications: ${insErr.message}`);
  }
  return { sent, items: items.length + more };
}
