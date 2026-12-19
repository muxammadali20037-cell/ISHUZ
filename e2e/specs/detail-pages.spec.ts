import { expect, test, type Page } from "@playwright/test";
import { USERS, asGuest, asMode, loginAs, sql } from "../support";

/**
 * I1 / 2026-10 · e'lon sahifalari ixcham: eng muhim ma'lumot (nomi, maosh, ish beruvchi, joy, grafik) birinchi ekranda,
 * qo'ng'iroq tavsifdan oldin, "Orqaga" — qidiruv natijalariga (o'sha joyiga), sahifa yonga siljimaydi.
 */

const TITLE = "Oshpaz — milliy taomlar (I1)";
const OTHER = "Ofitsiant — kafe (I1)";

async function seed() {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  await sql(
    `insert into public.employer_profiles (profile_id, employer_type, display_name, onboarding_completed_at)
     values ($1, 'person', 'Dilnoza opa', now()) on conflict (profile_id) do nothing`,
    [USERS.employer],
  );
  for (const [title, hours] of [[TITLE, 1], [OTHER, 2]] as const) {
    await sql(
      `insert into public.vacancies (owner_profile_id, title, region_id, district_id, category_id, description, status, salary_from, salary_to, salary_type, schedule, work_time_from, work_time_to, published_at, expires_at)
       select $1, $2, r.id, d.id, c.id,
         'Milliy taomlar oshpazi kerak. Palov, manti, lag''mon tayyorlay olish. Smena 2/2, ovqat va transport bilan. Tajriba 1 yildan.',
         'active', 5000000, 7000000, 'monthly', '2_2', '09:00', '18:00', now() - make_interval(hours => $3), now() + interval '10 days'
       from public.regions r join public.districts d on d.region_id = r.id and d.name_uz = 'Chilonzor tumani'
       cross join (select id from public.categories where slug = 'restaurant') c
       where r.slug = 'tashkent_city'`,
      [USERS.employer, title, hours],
    );
  }
  await sql(
    `insert into public.vacancy_contacts (vacancy_id, phone, show_phone)
     select id, '+998901112233', true from public.vacancies where owner_profile_id = $1 and title = $2`,
    [USERS.employer, TITLE],
  );
}

/**
 * pastki yopishqoq panel va menyudan yuqoridagi ko'rinadigan chegara. Panel — ekran kengligining yarmidan keng
 * (chetdagi tor «Fikr» tilchasi matnni yopmaydi, u chegara emas)
 */
async function visibleBottom(page: Page) {
  return page.evaluate(() => {
    const vh = window.innerHeight, vw = window.innerWidth;
    const fixed = Array.from(document.querySelectorAll("body *"))
      .filter((e) => {
        const s = getComputedStyle(e);
        const r = e.getBoundingClientRect();
        return (s.position === "fixed" || s.position === "sticky") && r.top > vh / 2 && r.height > 30 && r.width > vw / 2;
      })
      .map((e) => e.getBoundingClientRect().top);
    return Math.min(vh, ...fixed);
  });
}

test.beforeEach(seed);
test.afterEach(async () => {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
});

test("ish e'loni: nomi, maosh, ish beruvchi, joy va faktlar birinchi ekranda; qo'ng'iroq tavsifdan oldin; o'xshashlar ixcham", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  const [v] = await sql<{ slug: string }>("select slug from public.vacancies where title = $1", [TITLE]);
  await page.goto(`/jobs/${v!.slug}`);
  await page.waitForLoadState("networkidle");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(TITLE);

  const bottom = await visibleBottom(page);
  // birinchi ekranda (pastki panel ustida): maosh, ish beruvchi, joy, grafik va ish vaqti (sarlavhada bir qatorda)
  // kompaniyasiz ish beruvchi — umumiy "Ish beruvchi" emas, ismi (mehmonga — ega ismi)
  const header = main.locator("header").first();
  await expect(header).toContainText("Dilnoza");
  for (const loc of [main.getByText("5 000 000 – 7 000 000 so'm").first(), header.getByText(/^Dilnoza/).first(), header.getByText("Chilonzor tumani, Toshkent shahri"), header.getByText("09:00–18:00", { exact: true })]) {
    const box = (await loc.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(bottom);
  }
  // 2026-10: bo'limlar ochiq (tablar yo'q) — Vazifalar · Talablar · Sharoitlar · Manzil · Kompaniya, yuqorida havolalar
  const nav = main.getByRole("navigation", { name: "Vakansiya bo'limlari" });
  await expect(nav.getByRole("link")).toHaveText(["Vazifalar", "Talablar", "Sharoitlar", "Manzil", "Kompaniya"]);
  for (const name of ["Vazifalar", "Talablar", "Sharoitlar", "Manzil", "Kompaniya"]) await expect(main.getByRole("region", { name })).toBeAttached();
  // shartlar — ixcham ro'yxat (yorliq + qiymat)
  const facts = main.getByRole("region", { name: "Sharoitlar" }).locator("dl");
  for (const label of ["Ish grafigi", "Bandlik turi", "Ish shakli"]) await expect(facts.locator("dt", { hasText: label })).toBeVisible();
  await expect(facts).toContainText("09:00–18:00");
  await nav.getByRole("link", { name: "Manzil" }).click();
  await expect(page).toHaveURL(/#manzil$/);
  await expect(main.getByRole("heading", { level: 2, name: "Manzil" })).toBeInViewport();

  // aloqa bloki — bo'limlardan oldin. 2026-11-18 (ega, "raqam hammaga ko'rinsin"): mehmonga "Raqamni ko'rsatish" —
  // sahifada raqam yo'q (ommaviy yig'ishga qarshi), bosilganda server IP limiti bilan beradi (0084)
  const reveal = main.locator("[data-contact-guest]").getByRole("button", { name: "Raqamni ko'rsatish" });
  const about = main.getByRole("heading", { level: 2, name: "Vazifalar" });
  // sahifa boshidan hisoblanadi ("Manzil" havolasidan keyingi silliq aylantirish o'lchovga ta'sir qilmasin)
  const docTop = (l: typeof reveal) => l.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  expect(await docTop(reveal)).toBeLessThan(await docTop(about));
  await expect(main.locator("a[href^='tel:']")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("90 111 22 33");
  await reveal.click();
  const shown = main.locator("[data-revealed-phone]");
  // katta "Qo'ng'iroq qilish" va raqamning o'zi — ikkalasi ham qo'ng'iroq (2026-11-19)
  await expect(shown.locator("a[href='tel:+998901112233']")).toHaveCount(2);
  await expect(shown.locator("a[data-tel]")).toHaveText("+998 90 111 22 33");
  await expect(shown).toContainText("+998 90 111 22 33");

  // o'xshash vakansiya — ixcham qator
  const similar = main.getByRole("link", { name: new RegExp(OTHER.replace(/[()]/g, "\\$&")) });
  await expect(similar).toBeVisible();
  expect((await similar.boundingBox())!.height).toBeLessThanOrEqual(100);

  // telefon kengliklarida yonga siljimaydi
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);

  // kirgan foydalanuvchiga — qidiruv kartasidagi nom bilan bir xil ("Dilnoza opa")
  await loginAs(context, USERS.workerB);
  await page.reload();
  await expect(page.getByRole("main").locator("header").first()).toContainText("Dilnoza opa");
});

test("0074: vakansiya raqami kirgan foydalanuvchiga ochiladi, mehmonga — yo'q", async ({ page, context }) => {
  const [v] = await sql<{ slug: string; id: string }>("select slug, id from public.vacancies where title = $1", [TITLE]);
  await sql("delete from public.contact_reveals where viewer_profile_id = $1", [USERS.workerB]);
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  await page.goto(`/jobs/${v!.slug}`);
  const call = page.getByRole("main").getByRole("link", { name: "Qo'ng'iroq qilish" }).first();
  await expect(call).toHaveAttribute("href", "tel:+998901112233");
  await expect(page.getByRole("main").locator("[data-contact-guest]")).toHaveCount(0);
  // ko'rish jurnalga yozildi (limit uchun)
  const [log] = await sql<{ n: string }>("select count(*)::text as n from public.contact_reveals where viewer_profile_id = $1 and target_id = $2", [USERS.workerB, v!.id]);
  expect(log!.n).toBe("1");
});

test("'Orqaga': qidiruvdan kelganda — o'sha natijalarga; havola orqali ochilganda — ish ro'yxatiga (/jobs)", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  const results = "/search?mode=jobs&any=1&region=tashkent_city&district=all";
  await page.goto(results);
  await page.locator("main article").filter({ hasText: TITLE }).getByRole("heading").getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
  await page.getByRole("link", { name: "Orqaga" }).click();
  await page.waitForURL((u) => u.pathname === "/search" && u.searchParams.get("region") === "tashkent_city");
  await expect(page.locator("main article").filter({ hasText: TITLE })).toBeVisible();

  // to'g'ridan-to'g'ri havola (tarix yo'q) — to'liq filtrli ish ro'yxatiga (2026-10-31: sayt menyusidagi "Ish qidirish" bilan bir xil)
  const [v] = await sql<{ slug: string }>("select slug from public.vacancies where title = $1", [TITLE]);
  const fresh = await context.newPage();
  await fresh.goto(`/jobs/${v!.slug}`);
  await fresh.getByRole("link", { name: "Orqaga" }).click();
  await fresh.waitForURL((u) => u.pathname === "/jobs");
  await fresh.close();
});

test("ishchi e'loni: kasb va ism birinchi ekran tepasida, katta bo'sh rasm yo'q, faktlar ixcham, 'Bog'lanish' birinchi ekranda", async ({ page, context }) => {
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerB]);
  const [n] = await sql<{ id: string; category_id: string }>("select id, category_id from public.profession_nodes where name_uz = 'Buxgalter' and selectable limit 1");
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  const [w] = await sql<{ id: string }>(
    `insert into public.worker_profiles (profile_id, headline, about, region_id, profession_node_id, category_id, experience_level, onboarding_completed_at)
     values ($1, 'Buxgalter', 'Buxgalteriya, 1C, soliq hisobotlari. Kichik firmalarda 5 yil ishlaganman.', $2, $3, $4, '3_5y', now()) returning id`,
    [USERS.workerB, r!.id, n!.id, n!.category_id],
  );
  try {
    await loginAs(context, USERS.employer);
    await asMode(context, "employer");
    await page.goto(`/listing/${w!.id}`);
    await page.waitForLoadState("networkidle");
    const main = page.getByRole("main");
    // professional ko'rinish (ega, 2026-11-22): sarlavha — kasb, ostida odam qatori (ism, hudud)
    const h1 = main.getByRole("heading", { level: 1 });
    await expect(h1).toContainText("Buxgalter");
    expect((await h1.boundingBox())!.y).toBeLessThan(250); // avval ~460 px (240 px'lik rasm ostida)
    await expect(main.locator("[data-listing-person]")).toContainText("Botir");
    // rasm/kasb belgisi — ism yonida kichik
    const thumb = main.getByRole("img", { name: "Buxgalter" }).first();
    expect((await thumb.boundingBox())!.height).toBeLessThanOrEqual(64);
    const facts = main.locator("dl").first();
    for (const label of ["Hudud", "Tajriba"]) await expect(facts.locator("dt", { hasText: label })).toBeVisible();
    await expect(facts).toContainText("3 yildan ko'p");
    // bog'lanish bo'limi birinchi ekranda (pastki menyu ustida)
    const contact = main.locator("#contact");
    const bottom = await visibleBottom(page);
    expect((await contact.getByRole("heading", { name: "Bog'lanish" }).boundingBox())!.y).toBeLessThan(bottom);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  } finally {
    await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerB]);
  }
});
