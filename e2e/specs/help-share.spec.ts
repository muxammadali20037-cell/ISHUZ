import { expect, test, type Page } from "@playwright/test";
import { USERS, asGuest, asMode, loginAs, sql } from "../support";

/*
 * Ega (2026-12-24): «tepada telegram tugmasi… yordam degan tugma ham tursin, bosilsa meni nomerim chiqsin»;
 * «vakansiyalarni ulashish, e'lonlarni ulashish tugmasi bo'lsin».
 * Tepada — Telegram kanal va «Yordam» (raqam, qo'ng'iroq, kanal, taklif/shikoyat); ishchi va xizmat e'lonida «Ulashish»;
 * «E'lonlarim» ⋮ menyusida — faqat saytda ko'rinib turgan e'londa.
 */
test.use({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });

const SUPPORT = "+998774558045";
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("tepada: Telegram kanal va «Yordam» — raqam, qo'ng'iroq, kanal; tor telefonda nom sig'adi", async ({ page, context }) => {
  await asGuest(context);
  // 390 px (ko'p telefonlar): kanal tugmasi, «Yordam» va brend nomi — hammasi bir qatorda
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const tg = page.locator("[data-bar-telegram]");
  await expect(tg).toBeVisible();
  await expect(tg).toHaveAttribute("href", /t\.me\/ish_topdim_uz/);
  await expect(page.getByRole("banner").getByText("topdim")).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);

  await page.locator("[data-bar-help]").click();
  const sheet = page.locator("[data-help-sheet]");
  await expect(sheet).toBeVisible();
  await expect(sheet.locator("[data-help-phone]")).toHaveAttribute("href", `tel:${SUPPORT}`);
  await expect(sheet.locator("[data-help-phone]")).toContainText("+998 77 455 80 45");
  await expect(sheet.locator("[data-help-call]")).toHaveAttribute("href", `tel:${SUPPORT}`);
  await expect(sheet.locator("[data-help-channel]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();

  // 360 px: joy tor — kanal «Yordam» oynasida, tepada nom va «Yordam» qoladi
  await page.setViewportSize({ width: 360, height: 780 });
  await expect(tg).toBeHidden();
  await expect(page.locator("[data-bar-help]")).toBeVisible();
  await expect(page.getByRole("banner").getByText("topdim")).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);

  // 390 px, kirill va rus tilida ham nom qisqarmaydi (ega skrinshoti, 2026-12-25: «Ish topd…»)
  await page.setViewportSize({ width: 390, height: 844 });
  for (const loc of ["oz", "ru"]) {
    await context.addCookies([{ name: "ishuz_locale", value: loc, url: page.url() }]);
    await page.goto("/");
    await expect(page.locator("[data-bar-telegram]")).toBeVisible();
    const size = await page.evaluate(() => {
      const logo = [...document.querySelectorAll("[data-bar-logo]")].find((e) => (e as HTMLElement).offsetWidth > 0);
      const name = logo?.querySelector("[data-bar-name] span") as HTMLElement | null;
      return name ? { shown: name.clientWidth, needed: name.scrollWidth } : null;
    });
    expect(size && size.needed <= size.shown, `${loc}: ${JSON.stringify(size)}`).toBe(true);
  }
  await context.clearCookies({ name: "ishuz_locale" });
  await page.setViewportSize({ width: 360, height: 780 });

  // kirgan foydalanuvchi: panel baribir bir qatorga sig'adi
  await loginAs(context, USERS.workerA);
  await asMode(context, "worker");
  await page.goto("/");
  await expect(page.locator("[data-bar-help]")).toBeVisible();
  await expect(page.getByRole("banner").getByText("topdim")).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("[data-bar-telegram]")).toBeVisible();
  await expect(page.getByRole("banner").getByText("topdim")).toBeVisible();
});

test("ishchi e'loni: «Ulashish» — Telegram, nusxalash; egasida «E'lonni ulashish» va ⋮ menyuda", async ({ page, context, browserName }) => {
  test.setTimeout(90_000);
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerB]);
  const [n] = await sql<{ id: string }>("select id from public.profession_nodes where name_uz = 'Buxgalter' and selectable limit 1");
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  const [w] = await sql<{ id: string }>(
    `insert into public.worker_profiles (profile_id, headline, about, region_id, profession_node_id, experience_level, onboarding_completed_at)
     values ($1, 'Buxgalter', 'Buxgalteriya, 1C', $2, $3, '3_5y', now()) returning id`,
    [USERS.workerB, r!.id, n!.id],
  );

  // boshqa odam (ish beruvchi) ochadi
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await page.goto(`/listing/${w!.id}`);
  await page.locator("[data-listing-share='detail']").click();
  const sheet = page.locator("[data-listing-share-sheet]");
  await expect(sheet).toBeVisible();
  await expect(sheet.locator("[data-share-telegram]")).toBeVisible();
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await sheet.locator("[data-share-copy]").click();
    await expect(page.getByText("Havola nusxalandi")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(new RegExp(`/listing/${w!.id}$`));
  }

  // egasi: e'lon oynasida va «E'lonlarim» menyusida
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  await page.goto(`/listing/${w!.id}`);
  await expect(page.locator("[data-listing-share='owner']")).toBeVisible();
  await expect(page.locator("[data-listing-share='detail']")).toHaveCount(0);

  await page.goto("/cabinet/elonlar");
  const card = page.locator(`[data-my-worker='${w!.id}']`);
  await card.locator("[data-listing-menu]").click();
  await page.locator("[data-listing-menu-content] [data-listing-action='share']").click();
  await expect(page.locator("[data-listing-share-sheet]")).toBeVisible();
  await expect(page.locator("[data-listing-share-sheet] [data-share-telegram]")).toBeVisible();
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerB]);
});

test("xizmat e'loni: «Ulashish» bor, namuna (demo) e'londa yo'q", async ({ page, context }) => {
  await asGuest(context);
  await sql("delete from public.master_listings where owner_profile_id = $1", [USERS.workerB]);
  const [c] = await sql<{ id: string }>("select id from public.master_categories where slug = 'plumber'");
  const [real] = await sql<{ slug: string }>(
    `insert into public.master_listings (owner_profile_id, category_id, slug, display_name, title, description, status, is_demo)
     values ($1, $2, 'e2e-share-santexnik', 'Sardor', 'Santexnik', 'Kran, quvur, unitaz', 'active', false) returning slug`,
    [USERS.workerB, c!.id],
  );
  const [demo] = await sql<{ slug: string }>("select slug from public.master_listings where status = 'active' and is_demo limit 1");
  if (demo) {
    await page.goto(`/ustalar/${demo.slug}`);
    await expect(page.locator("[data-masters-contact]")).toBeVisible();
    await expect(page.locator("[data-listing-share]")).toHaveCount(0);
  }
  await page.goto(`/ustalar/${real!.slug}`);
  await page.locator("[data-listing-share='detail']").click();
  await expect(page.locator("[data-listing-share-sheet] [data-share-telegram]")).toBeVisible();
  await sql("delete from public.master_listings where owner_profile_id = $1", [USERS.workerB]);
});
