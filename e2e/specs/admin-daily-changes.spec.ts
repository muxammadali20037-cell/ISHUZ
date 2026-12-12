import { expect, test } from "@playwright/test";
import { USERS, loginAs, sql, stack } from "../support";

/**
 * Kunlik «Bugungi o'zgarishlar» (ega, 2026-12-12: "har kuni kechki soat 9 da admin botiga nima o'zgartirgan bo'lsak
 * tashlab turish kerak"): pg_cron 21:00 da chaqiradi → har admin'ga bitta bildirishnoma (sayt + Telegram navbati),
 * matni — docs/CHANGELOG.md dagi bugungi sarlavhalar (sayt bilan birga chiqarilgan fayl).
 */

async function cleanup() {
  await sql("delete from public.notifications where dedupe_key like 'daily_changes:%'");
}

test.beforeEach(async () => {
  await cleanup();
  await sql(
    `insert into public.admin_users (profile_id, role, permissions, is_active) values ($1, 'super_admin', '{}', true)
     on conflict (profile_id) do update set is_active = true, role = 'super_admin'`,
    [USERS.workerB],
  );
});
test.afterEach(async () => {
  await cleanup();
  await sql("delete from public.admin_users where profile_id = $1", [USERS.workerB]);
});

test("cron: secret'siz 401; qo'lda (force) — admin'ga bitta bildirishnoma, Telegram navbatida, takrorlanmaydi", async ({ request, page, context }) => {
  const url = `${stack.app}/api/cron/daily-changes`;
  expect((await request.get(`${url}?force=1`)).status()).toBe(401);
  const first = await request.get(`${url}?force=1`, { headers: { authorization: "Bearer e2e-cron" } });
  expect(first.status()).toBe(200);
  expect((await first.json()).sent).toBeGreaterThanOrEqual(1);

  const rows = await sql<{ link: string; kind: string; tg_status: string; items: string[] }>(
    "select link, payload->>'kind' as kind, tg_status, payload->'items' as items from public.notifications where profile_id = $1 and dedupe_key like 'daily_changes:%'",
    [USERS.workerB],
  );
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ link: "/admin", kind: "daily_changes" });
  // Telegram bot orqali ham ketadi (bildirishnoma navbati); bog'lanmagan bo'lsa — navbatga qo'yilmaydi
  expect(["queued", "sent", "skipped", "none"]).toContain(rows[0]!.tg_status);
  expect(Array.isArray(rows[0]!.items)).toBe(true);
  // sarlavhalar CHANGELOG'dan: formatdagi sana va ` belgisi qolmaydi
  for (const item of rows[0]!.items) expect(item).not.toMatch(/^##|`/);

  const again = await request.get(`${url}?force=1`, { headers: { "x-cron-secret": "e2e-cron" } });
  expect(await again.json()).toMatchObject({ ok: true, sent: 0, skipped: "already_sent" });

  await loginAs(context, USERS.workerB, "aal2");
  await page.goto("/notifications");
  await expect(page.getByText(/^Bugungi o'zgarishlar: \d{1,2}-/).first()).toBeVisible();
});

test("oddiy foydalanuvchi admin emas — unga yuborilmaydi", async ({ request }) => {
  await sql("delete from public.admin_users where profile_id = $1", [USERS.workerB]);
  await request.get(`${stack.app}/api/cron/daily-changes?force=1`, { headers: { authorization: "Bearer e2e-cron" } });
  const rows = await sql("select 1 from public.notifications where profile_id = $1 and dedupe_key like 'daily_changes:%'", [USERS.workerB]);
  expect(rows).toHaveLength(0);
});
