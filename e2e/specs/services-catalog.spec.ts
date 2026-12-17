import { expect, test } from "@playwright/test";
import { USERS, asGuest, loginAs, sql } from "../support";

/**
 * 0111 · Xizmatlar katalogi va qidiruv (ega, 2026-12-17: master prompt «Katalog + AI qidiruv»), haqiqiy baza bilan:
 *  - mijoz muammoni oddiy so'z bilan yozadi ("Kranimdan suv oqyapti") → «Tushundim: Santexnik › Kran va smesitel», faqat
 *    bazadagi e'lonlar; tushunarsiz gap — halol tushuntirish (soxta natija yo'q);
 *  - tibbiy xizmat — «Malakasi tekshirilmagan» belgisi va ogohlantirish;
 *  - qidiruv statistikasi (foydalanuvchi ID'siz) → admin noto'g'ri tushunilganini tuzatadi → keyingi safar lug'atdan topiladi;
 *  - admin katalogga xizmat qo'shadi → bo'lim sahifasida ko'rinadi.
 * Stendda AI kaliti yo'q — lug'at yo'li (AI yo'li — service-search.test.ts).
 */
test.describe.configure({ mode: "serial" });

const ODD = "salom qalaysiz";
test.beforeAll(async () => {
  await sql("delete from public.rate_limits where key like 'msl:%'");
  await sql("delete from public.master_search_logs");
  await sql("update public.master_services set synonyms = array_remove(synonyms, $1)", [ODD]);
  await sql("delete from public.master_services where slug = 'e2e_test_svc'");
});
test.afterAll(async () => {
  await sql("update public.master_services set synonyms = array_remove(synonyms, $1)", [ODD]);
  await sql("delete from public.master_services where slug = 'e2e_test_svc'");
  await sql("delete from public.master_search_logs");
});

test("mijoz muammosini yozadi → aniq xizmat tanib olinadi, natijalar — faqat bazadagi e'lonlar", async ({ page, context }) => {
  await asGuest(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ustalar");
  const box = page.locator("[data-service-search] [data-service-q]");
  await expect(box).toHaveAttribute("placeholder", "Masalan: uyimni tozalash kerak, printerim buzildi...");
  await box.fill("Kranimdan suv oqyapti");
  await box.press("Enter");
  await page.waitForURL(/\/ustalar\/qidiruv\?q=Kranimdan/);
  const understood = page.locator("[data-masters-understood='dictionary']");
  await expect(understood.locator("[data-understood-service]")).toHaveText(/Santexnik\s*›\s*Kran va smesitel/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kran va smesitel");
  const [row] = await sql<{ n: string }>(
    "select count(*)::text as n from public.master_listings l join public.master_categories c on c.id = l.category_id where l.status = 'active' and c.slug = 'plumber'",
  );
  await expect(page.locator("[data-masters-results] [data-master-card]")).toHaveCount(Number(row!.n));
  // sahifada gorizontal siljish yo'q (telefon)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  // qidiruv yozildi: so'rov va tanilgan xizmat, foydalanuvchi ID'si yo'q
  await expect
    .poll(async () => (await sql<{ q: string; source: string; svc: string | null }>(
      "select l.query as q, l.source, s.slug as svc from public.master_search_logs l left join public.master_services s on s.id = l.service_id order by l.id desc limit 1",
    ))[0])
    .toEqual({ q: "Kranimdan suv oqyapti", source: "dictionary", svc: "taps" });

  // tushunarsiz gap — "tushunolmadim" (filtr va soxta natija yo'q)
  await page.goto(`/ustalar/qidiruv?q=${encodeURIComponent(ODD)}`);
  await expect(page.locator("[data-masters-unknown]")).toContainText("Nima kerakligini aniq tushunolmadim");
  await expect(page.locator("[data-master-card]")).toHaveCount(0);
  await expect(page.locator("[data-masters-filters-box]")).toBeHidden();
});

test("bo'lim → aniq xizmat chipi → shu xizmat; tibbiy xizmatda «Malakasi tekshirilmagan»", async ({ page, context }) => {
  await asGuest(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ustalar/bolim/health");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sog'liq va parvarish");
  await expect(page.locator("[data-license-note]")).toContainText("malakasi va hujjatlari platforma tomonidan tekshirilmagan");
  await page.locator("[data-service='health.injection']").click();
  await page.waitForURL(/x=health\.injection/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ukol va tomchi (malakali)");
  await expect(page.locator("[data-license-note]")).toBeVisible();
  await expect(page.locator("[data-masters-chips] a[aria-current='page']")).toHaveText("Ukol va tomchi (malakali)");
  const cards = page.locator("[data-masters-results] [data-master-card]");
  await expect(cards.first()).toBeVisible();
  await expect(cards.first().locator("[data-license-badge]")).toHaveText("Malakasi tekshirilmagan");
  // e'lon sahifasida ham
  await cards.first().locator("h3 a").click();
  await expect(page.locator("[data-masters-detail] [data-license-note]")).toContainText("Malakasi tekshirilmagan");

  // oddiy xizmatda belgi yo'q
  await page.goto("/ustalar/qidiruv?x=plumber.taps");
  await expect(page.locator("[data-masters-results] [data-master-card]").first()).toBeVisible();
  await expect(page.locator("[data-license-badge], [data-license-note]")).toHaveCount(0);
});

test("admin: tushunilmagan so'rovni to'g'ri xizmatga bog'laydi → keyingi safar lug'atdan topiladi; katalogga xizmat qo'shadi", async ({ page, context }) => {
  await sql(
    `insert into public.admin_users (profile_id, role, permissions, is_active) values ($1, 'super_admin', '{}', true)
     on conflict (profile_id) do update set is_active = true, role = 'super_admin'`,
    [USERS.workerB],
  );
  await expect.poll(async () => (await sql("select 1 from public.master_search_logs where query = $1", [ODD])).length).toBe(1);
  await page.setViewportSize({ width: 1280, height: 900 });
  await loginAs(context, USERS.workerB, "aal2");
  await page.goto("/admin/xizmatlar/qidiruv");
  await expect(page.locator("[data-search-stats]")).toContainText("Qidiruvlar");
  const item = page.locator("[data-search-log]").filter({ hasText: ODD });
  await expect(item).toContainText("tushunilmadi");
  const [leak] = await sql<{ id: string }>(
    "select s.id from public.master_services s join public.master_categories c on c.id = s.category_id where c.slug = 'plumber' and s.slug = 'leak'",
  );
  await item.locator("select").selectOption(`s:${leak!.id}`);
  await item.getByRole("button", { name: "Tuzatish" }).click();
  await expect(item).toContainText("Tuzatildi");
  expect((await sql<{ ok: boolean }>("select $1 = any (synonyms) as ok from public.master_services where id = $2", [ODD, leak!.id]))[0]!.ok).toBe(true);

  // endi shu gap lug'atdan darhol topiladi
  await page.goto(`/ustalar/qidiruv?q=${encodeURIComponent(ODD)}`);
  await expect(page.locator("[data-masters-understood='dictionary'] [data-understood-service]")).toHaveText(/Santexnik\s*›\s*Oqishni tuzatish/);

  // katalog: «Santexnik»ka yangi xizmat → bo'lim sahifasida chip
  await page.goto("/admin/xizmatlar");
  await expect(page.getByRole("heading", { level: 1, name: "Xizmatlar katalogi" })).toBeVisible();
  await page.locator("[data-admin-category='plumber'] [data-admin-add-service]").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Slug").fill("e2e_test_svc");
  await sheet.getByLabel("Nomi (o'zbekcha, lotin)").fill("Sinov xizmati");
  await sheet.getByLabel("Nomi (ruscha)").fill("Тестовая услуга E2E");
  await sheet.getByLabel("Nomi (inglizcha)").fill("Test service E2E");
  await sheet.getByLabel("Sinonimlar (qidiruv uchun)").fill("sinovxizmat, e2exizmat");
  await sheet.getByRole("button", { name: "Saqlash" }).click();
  await expect(sheet).toBeHidden();
  const [svc] = await sql<{ name_oz: string; synonyms: string[] }>("select name_oz, synonyms from public.master_services where slug = 'e2e_test_svc'");
  expect(svc).toEqual({ name_oz: "Синов хизмати", synonyms: ["sinovxizmat", "e2exizmat"] });
  await page.goto("/ustalar/bolim/home");
  await expect(page.locator("[data-service='plumber.e2e_test_svc']")).toHaveText("Sinov xizmati");
});
