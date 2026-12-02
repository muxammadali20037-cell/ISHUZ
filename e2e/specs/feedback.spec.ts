import { expect, test } from "@playwright/test";
import { USERS, asGuest, loginAs, sql } from "../support";

/**
 * Taklif va shikoyat (ega, 2026-12-02: "har bitta oynada bo'lsin — odamlarning taklifi, shikoyati muhim"; joyi — C varianti:
 * o'ng chetda «Fikr» tilchasi). Mehmon ham yuboradi; admin panelda ro'yxat va adminga bildirishnoma (Telegram — fon ishi).
 */
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

const TAG = "e2e-feedback";

test.beforeEach(async () => {
  await sql("delete from public.feedback where message like $1", [`%${TAG}%`]);
  await sql("delete from public.rate_limits where key like 'feedback:%'");
  await sql("delete from public.notifications where payload->>'kind' = 'feedback'");
  await sql(
    `insert into public.admin_users (profile_id, role, permissions, is_active) values ($1, 'super_admin', '{}', true)
     on conflict (profile_id) do update set is_active = true, role = 'super_admin'`,
    [USERS.workerB],
  );
});
test.afterEach(async () => {
  await sql("delete from public.feedback where message like $1", [`%${TAG}%`]);
  await sql("delete from public.notifications where payload->>'kind' = 'feedback'");
  await sql("delete from public.admin_users where profile_id = $1", [USERS.workerB]);
});

test("«Fikr» har sahifada: mehmon shikoyat yuboradi → bazada (sahifa bilan), adminga bildirishnoma; admin «Hal qilindi» qiladi", async ({ page, context, browser }) => {
  await asGuest(context);
  for (const path of ["/", "/jobs", "/kasblar", "/companies"]) {
    await page.goto(path);
    await expect(page.locator("[data-feedback-tab]"), path).toBeVisible();
  }

  await page.goto("/jobs?q=oshpaz");
  await page.locator("[data-feedback-tab]").click();
  const sheet = page.getByRole("dialog", { name: "Taklif va shikoyat" });
  await expect(sheet).toBeVisible();
  const send = sheet.locator("[data-feedback-send]");
  await expect(send).toBeDisabled();
  await sheet.getByRole("radio", { name: "Shikoyat" }).click();
  await sheet.getByLabel("Xabaringiz").fill(`Telefon raqami ochilmayapti ${TAG}`);
  await sheet.getByLabel("Telefon yoki Telegram (ixtiyoriy)").fill("@mehmon_e2e");
  await send.click();
  await expect(page.getByText("Rahmat! Xabaringiz yuborildi.")).toBeVisible();
  await expect(sheet).toBeHidden();

  const rows = await sql<{ kind: string; contact: string | null; page: string | null; profile_id: string | null; status: string; locale: string | null }>(
    "select kind, contact, page, profile_id, status, locale from public.feedback where message like $1",
    [`%${TAG}%`],
  );
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ kind: "complaint", contact: "@mehmon_e2e", profile_id: null, status: "new", locale: "uz" });
  expect(rows[0]!.page).toMatch(/^\/jobs\?/);
  // adminga bildirishnoma (javobdan keyin yoziladi)
  await expect
    .poll(async () => (await sql<{ n: number }>("select count(*)::int as n from public.notifications where profile_id = $1 and payload->>'kind' = 'feedback' and link = '/admin/feedback'", [USERS.workerB]))[0]!.n)
    .toBe(1);

  // admin panel: ro'yxatda, "Hal qilindi"
  const adminCtx = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  await loginAs(adminCtx, USERS.workerB, "aal2");
  const admin = await adminCtx.newPage();
  await admin.goto("/admin/feedback");
  await expect(admin.getByRole("heading", { level: 1, name: "Taklif va shikoyatlar" })).toBeVisible();
  const row = admin.getByRole("row").filter({ hasText: TAG });
  await expect(row).toContainText("Shikoyat");
  await expect(row).toContainText("Mehmon");
  await expect(row).toContainText("@mehmon_e2e");
  await row.getByRole("button", { name: "Hal qilindi" }).click();
  await expect.poll(async () => (await sql<{ status: string }>("select status from public.feedback where message like $1", [`%${TAG}%`]))[0]!.status).toBe("done");
  await adminCtx.close();
});

test("kirgan foydalanuvchi taklifi uning profiliga bog'lanadi; soatiga 5 tadan ortig'i qabul qilinmaydi; oddiy foydalanuvchi admin ro'yxatini ko'rmaydi", async ({ page, context }) => {
  await loginAs(context, USERS.workerA);
  await page.goto("/jobs");
  for (let i = 1; i <= 6; i++) {
    await page.locator("[data-feedback-tab]").click();
    const sheet = page.getByRole("dialog", { name: "Taklif va shikoyat" });
    await sheet.getByLabel("Xabaringiz").fill(`Maosh filtri kerak ${i} ${TAG}`);
    await sheet.locator("[data-feedback-send]").click();
    if (i <= 5) {
      await expect(page.getByText("Rahmat! Xabaringiz yuborildi.").last()).toBeVisible();
      await expect(sheet).toBeHidden();
    } else {
      await expect(sheet).toBeVisible();
    }
  }
  const [{ n, mine }] = (await sql<{ n: number; mine: number }>(
    "select count(*)::int as n, count(*) filter (where profile_id = $2)::int as mine from public.feedback where message like $1",
    [`%${TAG}%`, USERS.workerA],
  )) as [{ n: number; mine: number }];
  expect(n).toBe(5);
  expect(mine).toBe(5);
  const res = await page.goto("/admin/feedback");
  expect(res?.status()).toBe(404);
});
