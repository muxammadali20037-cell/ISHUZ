import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { USERS, asGuest, asMode, loginAs, sql } from "../support";

/** «Taklif va shikoyat» oynasi — «Yordam» menyusidan (pastki o'ngdagi dumaloq tugma endi Telegram kanalga olib boradi, 2026-12-26) */
async function openFeedbackSheet(page: import("@playwright/test").Page) {
  const bar = page.locator("[data-bar-help]");
  if (await bar.isVisible()) await bar.click();
  else await page.locator("[data-side-help]").first().click();
  await page.locator("[data-help-feedback]").click();
}

/**
 * Taklif va shikoyat (ega, 2026-12-02: "har bitta oynada bo'lsin — odamlarning taklifi, shikoyati muhim"; joyi — C varianti:
 * o'ng chetda «Fikr» tilchasi). Mehmon ham yuboradi; admin panelda ro'yxat va adminga bildirishnoma (Telegram — fon ishi).
 */
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

const TAG = "e2e-feedback";

// 0100 sinovlari matnsiz yuboradi — sahifa yo'lidagi belgi bilan tozalanadi
const PAGE_TAG = "ref=e2e-fb";
const cleanup = () => sql("delete from public.feedback where message like $1 or page like $2", [`%${TAG}%`, `%${PAGE_TAG}%`]);

test.beforeEach(async () => {
  await cleanup();
  await sql("delete from public.rate_limits where key like 'feedback:%'");
  await sql("delete from public.notifications where payload->>'kind' = 'feedback'");
  await sql(
    `insert into public.admin_users (profile_id, role, permissions, is_active) values ($1, 'super_admin', '{}', true)
     on conflict (profile_id) do update set is_active = true, role = 'super_admin'`,
    [USERS.workerB],
  );
});
test.afterEach(async () => {
  await cleanup();
  await sql("delete from public.notifications where payload->>'kind' = 'feedback'");
  await sql("delete from public.admin_users where profile_id = $1", [USERS.workerB]);
});

test("«Fikr» har sahifada: mehmon shikoyat yuboradi → bazada (sahifa bilan), adminga bildirishnoma; admin «Hal qilindi» qiladi", async ({ page, context, browser }) => {
  await asGuest(context);
  for (const path of ["/", "/jobs", "/kasblar", "/companies"]) {
    await page.goto(path);
    await expect(page.locator("[data-feedback-tab]"), path).toBeVisible();
  }
  // dumaloq tugma — Telegram kanal (ega, 2026-12-26)
  await expect(page.locator("[data-feedback-fab][data-fab-channel]")).toHaveAttribute("aria-label", "Telegram kanalimiz");

  await page.goto("/jobs?q=oshpaz");
  await openFeedbackSheet(page);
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
    await openFeedbackSheet(page);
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

test("0100 «Joyini ko'rsatish»: mehmon yoqmagan joyga bosadi → ekran rasmi va joy nomi, matnsiz yuboriladi; rasmni faqat admin ko'radi", async ({ page, context, browser }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await page.goto(`/jobs?${PAGE_TAG}`);
  await page.waitForLoadState("networkidle");
  const filters = page.getByRole("button", { name: "Barcha filtrlar" });
  const box = (await filters.boundingBox())!;

  await openFeedbackSheet(page);
  const sheet = page.getByRole("dialog", { name: "Taklif va shikoyat" });
  await sheet.getByRole("button", { name: "Joyini ko'rsatish" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("status").filter({ hasText: "Yoqmagan yoki ishlamayotgan joyga bosing" })).toBeVisible();
  // sahifadagi tugma bosilmaydi — faqat joy belgilanadi
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(sheet).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("dialog", { name: /filtr/i })).toHaveCount(0);
  const target = sheet.locator("[data-feedback-target]");
  await expect(target).toContainText("Joy belgilandi");
  await expect(target).toContainText("«Barcha filtrlar»");
  await expect(target.locator("[data-feedback-shot]")).toBeVisible();
  await expect(sheet.getByLabel("Nima bo'ldi? (ixtiyoriy)")).toBeVisible();
  // matnsiz yuboriladi
  await sheet.locator("[data-feedback-send]").click();
  await expect(page.getByText("Rahmat! Xabaringiz yuborildi.")).toBeVisible();

  const [row] = await sql<{ id: string; message: string; shot_path: string | null; label: string; device: string; vp: string; app: string; ua: string | null }>(
    `select id, message, shot_path, context->'target'->>'label' as label, context->>'device' as device, context->>'vp' as vp, context->>'app' as app, context->>'ua' as ua
       from public.feedback where page like $1`,
    [`%${PAGE_TAG}%`],
  );
  expect(row).toMatchObject({ message: "", label: "Barcha filtrlar", device: "phone", vp: "390x844", app: "site" });
  expect(row!.ua).toBeTruthy();
  expect(row!.shot_path).toMatch(/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.jpg$/);
  const file = path.resolve("e2e/.stack/storage/feedback", row!.shot_path!);
  const bytes = fs.readFileSync(file);
  expect([bytes[0], bytes[1], bytes[2]]).toEqual([0xff, 0xd8, 0xff]);
  await expect
    .poll(async () => (await sql<{ shot: boolean }>("select (payload->>'shot')::boolean as shot from public.notifications where profile_id = $1 and payload->>'kind' = 'feedback'", [USERS.workerB]))[0]?.shot)
    .toBe(true);

  // rasm: mehmon — kirishga yo'naltiriladi, oddiy foydalanuvchi — 404, admin — rasm (panelda ham ko'rinadi)
  const guestRes = await page.request.get(`/admin/feedback/shot/${row!.id}`, { maxRedirects: 0 });
  expect(guestRes.status()).toBe(307);
  expect(guestRes.headers()["location"]).toContain("/auth");
  const userCtx = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  await loginAs(userCtx, USERS.workerA);
  expect((await userCtx.request.get(`/admin/feedback/shot/${row!.id}`, { maxRedirects: 0 })).status()).toBe(404);
  await userCtx.close();
  const adminCtx = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  await loginAs(adminCtx, USERS.workerB, "aal2");
  const shotRes = await adminCtx.request.get(`/admin/feedback/shot/${row!.id}`);
  expect(shotRes.status()).toBe(200);
  expect(shotRes.headers()["content-type"]).toBe("image/jpeg");
  expect(shotRes.headers()["cache-control"]).toContain("no-store");
  const admin = await adminCtx.newPage();
  await admin.goto("/admin/feedback");
  const adminRow = admin.getByRole("row").filter({ has: admin.locator(`a[href="/admin/feedback/shot/${row!.id}"]`) });
  await expect(adminRow).toContainText("Bosilgan joy: «Barcha filtrlar»");
  await expect(adminRow).toContainText("Telefon · Sayt · 390×844");
  await expect.poll(() => adminRow.locator("img").evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(300);
  await adminCtx.close();
});

test("0100 xato chiqsa — «Xabar berish»: oyna xato matni bilan ochiladi, matnsiz yuboriladi; oxirgi xatolar ham boradi", async ({ page, context }) => {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  await sql(
    `insert into public.employer_profiles (profile_id, employer_type, display_name, onboarding_completed_at)
     values ($1, 'person', 'Dilnoza opa', now()) on conflict (profile_id) do nothing`,
    [USERS.employer],
  );
  const [v] = await sql<{ slug: string }>(
    `insert into public.vacancies (owner_profile_id, title, region_id, district_id, category_id, description, status, salary_from, salary_type, schedule, published_at, expires_at)
     select $1, 'Oshpaz (fikr e2e)', r.id, d.id, c.id, 'Milliy taomlar oshpazi kerak, tajriba 1 yildan.', 'active', 5000000, 'monthly', '2_2', now(), now() + interval '10 days'
     from public.regions r join public.districts d on d.region_id = r.id and d.name_uz = 'Chilonzor tumani'
     cross join (select id from public.categories where slug = 'restaurant') c where r.slug = 'tashkent_city'
     returning slug`,
    [USERS.employer],
  );
  try {
    await loginAs(context, USERS.workerA);
    await asMode(context, "worker");
    await page.goto(`/jobs/${v!.slug}?${PAGE_TAG}`);
    await page.waitForLoadState("networkidle");
    // server amallari yetib bormaydi (internet uzilgandek)
    await page.route("**/*", (route) => (route.request().method() === "POST" && route.request().headers()["next-action"] ? route.abort() : route.continue()));
    await page.getByRole("button", { name: "Saqlash" }).first().click();
    const report = page.locator("[data-toast-report]");
    await expect(report).toHaveText("Xabar berish");
    await page.unroute("**/*");
    await report.click();

    const sheet = page.getByRole("dialog", { name: "Taklif va shikoyat" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("radio", { name: "Shikoyat" })).toHaveAttribute("aria-checked", "true");
    await expect(sheet.locator("[data-feedback-error]")).toContainText("Internet bilan aloqa yo'q");
    await sheet.locator("[data-feedback-send]").click();
    await expect(page.getByText("Rahmat! Xabaringiz yuborildi.")).toBeVisible();

    const [row] = await sql<{ kind: string; message: string; error: string; kinds: string[] }>(
      `select kind, message, context->>'error' as error, array(select e->>'k' from jsonb_array_elements(context->'errors') e) as kinds
         from public.feedback where page like $1`,
      [`%${PAGE_TAG}%`],
    );
    expect(row).toMatchObject({ kind: "complaint", message: "" });
    expect(row!.error).toContain("Internet bilan aloqa yo'q");
    expect(row!.kinds).toEqual(expect.arrayContaining(["action", "toast"]));
  } finally {
    await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  }
});

test("«Fikr» tugmasi (B varianti): pastki panellar ustida, varaqlaganda yumshoq yashirinadi, sahifa almashganda o'chib-yonmaydi", async ({ page, context }) => {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  await sql(
    `insert into public.employer_profiles (profile_id, employer_type, display_name, onboarding_completed_at)
     values ($1, 'person', 'Dilnoza opa', now()) on conflict (profile_id) do nothing`,
    [USERS.employer],
  );
  for (let i = 0; i < 8; i++) {
    await sql(
      `insert into public.vacancies (owner_profile_id, title, region_id, district_id, category_id, description, status, salary_from, salary_type, schedule, published_at, expires_at)
       select $1, $2, r.id, d.id, c.id, 'Milliy taomlar oshpazi kerak, tajriba 1 yildan.', 'active', 5000000, 'monthly', '2_2', now() - make_interval(hours => $3), now() + interval '10 days'
       from public.regions r join public.districts d on d.region_id = r.id and d.name_uz = 'Chilonzor tumani'
       cross join (select id from public.categories where slug = 'restaurant') c where r.slug = 'tashkent_city'`,
      [USERS.employer, `Oshpaz fab ${i + 1}`, i + 1],
    );
  }
  try {
    await asGuest(context);
    await asMode(context, "worker");
    await page.goto("/jobs");
    const fab = page.locator("[data-feedback-fab]");
    await expect(fab).toBeVisible();
    // dumaloq, 44 px dan katta, pastki menyu ustida
    const box = (await fab.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    const nav = (await page.locator("nav.bottom-nav").boundingBox())!;
    await expect.poll(async () => (await fab.boundingBox())!.y + box.height).toBeLessThanOrEqual(nav.y - 4);

    // sahifa almashganda — o'sha tugma (qayta yaratilmaydi, o'chib-yonmaydi)
    await fab.evaluate((el) => ((el as HTMLElement).dataset.zzSame = "1"));
    await page.locator("nav.bottom-nav").getByRole("link", { name: "Bosh sahifa" }).click();
    await page.waitForURL((u) => u.pathname === "/");
    await expect(page.locator("[data-feedback-fab][data-zz-same='1']")).toHaveCount(1);

    // e'lon sahifasi: "Bog'lanish" paneli ustida turadi
    const [v] = await sql<{ slug: string }>("select slug from public.vacancies where owner_profile_id = $1 limit 1", [USERS.employer]);
    await page.goto(`/jobs/${v!.slug}`);
    await page.waitForLoadState("networkidle");
    const bar = page.locator("[data-mobile-actions]");
    await expect(bar).toBeVisible();
    const b = (await bar.boundingBox())!;
    await expect.poll(async () => (await fab.boundingBox())!.y + (await fab.boundingBox())!.height).toBeLessThanOrEqual(b.y);

    // varaqlash: pastga — yashirinadi (bosilmaydi), tepaga — qaytadi
    await page.goto("/jobs");
    await page.waitForLoadState("networkidle");
    await page.mouse.wheel(0, 600);
    await expect.poll(() => fab.evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
    await page.mouse.wheel(0, -300);
    await expect.poll(() => fab.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  } finally {
    await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  }
});
