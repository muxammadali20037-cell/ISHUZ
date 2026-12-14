import { expect, test, type Page } from "@playwright/test";
import { USERS, asGuest, asMode, loginAs, sql } from "../support";

/** C8.7 · kabinet, e'lon sahifasi, profil: holat va keyingi amal tushunarli, bitta aksent rang, o'zbekcha atamalar */

async function activeVacancy() {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  const [n] = await sql<{ id: string }>("select id from public.profession_nodes where name_uz = 'Buxgalter' and selectable limit 1");
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  const [v] = await sql<{ slug: string }>(
    `insert into public.vacancies (owner_profile_id, title, region_id, description, status, profession_node_id, salary_negotiable, published_at, expires_at)
     values ($1, 'Buxgalter', $2, 'Kichik do''konga buxgalter kerak, haftasiga 5 kun', 'active', $3, true, now(), timestamptz '2026-10-22 12:00+05')
     returning slug`,
    [USERS.employer, r!.id, n!.id],
  );
  return v!.slug;
}

async function bigBrandSurfaces(page: Page) {
  return page.evaluate(() => {
    // token ranglari brauzer hisoblagan ko'rinishda (5.0 tokenlari oklch da — namuna element orqali)
    const brand = ["--primary", "--success"].map((v) => {
      const probe = document.createElement("span");
      probe.style.backgroundColor = `var(${v})`;
      document.body.append(probe);
      const c = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return c;
    });
    return Array.from(document.querySelectorAll<HTMLElement>("main *")).filter((el) => brand.includes(getComputedStyle(el).backgroundColor) && el.getBoundingClientRect().height >= 80).length;
  });
}

test.afterEach(async () => {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerB]);
});

test("kabinet: faol e'lon muddati 'gacha' bilan; 'Ishchi topdim' yopuvchi amal — eng yorqin tugma emas", async ({ page, context }) => {
  await activeVacancy();
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  // e'lonlar — "E'lonlarim" bo'limida (2026-11-21: pastki menyuning 2-bo'limi, "Faol" yorlig'i)
  await page.goto("/cabinet/elonlar");
  await expect(page.getByText("22-oktabr 2026 gacha qidiruvda")).toBeVisible();
  // «Ishchi topdim» — yopuvchi amal: kartada yorqin tugma emas, «⋮» menyuning oddiy qatori (2026-12-14)
  await expect(page.locator("main").getByRole("button", { name: "Ishchi topdim" })).toHaveCount(0);
  await page.locator("[data-listing-menu]").first().click();
  const found = page.locator("[data-listing-menu-content]").getByRole("menuitem", { name: "Ishchi topdim" });
  await expect(found).toBeVisible();
  const bg = await found.evaluate((el) => getComputedStyle(el).backgroundColor);
  // 5.0 tokenlari oklch da — token rangi brauzer hisoblagan ko'rinishda (namuna element orqali) solishtiriladi
  const success = await page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.backgroundColor = "var(--success)";
    document.body.append(probe);
    const c = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return c;
  });
  expect(bg).not.toBe(success);
  await page.keyboard.press("Escape");
  // Profil sodda (2026-11-21): "yangi e'lon" bloki yo'q; rejim almashtirgichi yo'q; rol — "Boshqa sozlamalar" ichida
  await page.goto("/cabinet");
  await expect(page.getByRole("link", { name: "Ish e'loni berish" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "O'zim haqimda e'lon berish" })).toHaveCount(0);
  await expect(page.getByRole("radiogroup", { name: "Rejim" })).toHaveCount(0);
  await page.locator("main [data-fold='more'] [data-fold-toggle]").click();
  await expect(page.locator("main [data-role-switch]")).toHaveText(/Ish izlovchiga o'tish/);
});

test("vakansiya sahifasi: bandlik turi o'zbekcha ('To'liq kun', 'Full-time' emas)", async ({ page, context }) => {
  const slug = await activeVacancy();
  await asGuest(context);
  await page.goto(`/jobs/${slug}`);
  // sarlavhadagi shartlar qatorida va "Sharoitlar" bo'limida
  await expect(page.getByText("To'liq kun").first()).toBeVisible();
  await expect(page.getByText("Full-time")).toHaveCount(0);
  // kasb yo'li o'z qatorida: mobil'da qator boshida yolg'iz "·" qolmaydi
  await expect(page.locator("main span[aria-hidden]").filter({ hasText: /^·$/ })).toHaveCount(0);
});

test("profil tanlovi (hali profili yo'q foydalanuvchi): ikki teng neytral karta, takrorlangan izoh yo'q", async ({ page, context }) => {
  // ishchi ham, ish beruvchi ham profili yo'q — /profile tanlov ekraniga olib boradi (boshqa testlar qoldirgan holatga bog'liq emas)
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerA]);
  await loginAs(context, USERS.workerA);
  await page.goto("/profile");
  await page.waitForURL(/\/onboarding/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await bigBrandSurfaces(page)).toBe(0);
  await expect(page.getByText(/ikkala rejim/i)).toHaveCount(1);
});

test("ishchi e'loni (egasi): holat neytral kartada; ikonka plitasida 'Kasb tasviri' yozuvi yo'q", async ({ page, context }) => {
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerB]);
  const [n] = await sql<{ id: string }>("select id from public.profession_nodes where name_uz = 'Buxgalter' and selectable limit 1");
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  const [w] = await sql<{ id: string }>(
    `insert into public.worker_profiles (profile_id, headline, about, region_id, profession_node_id, experience_level, onboarding_completed_at)
     values ($1, 'Buxgalter', 'Buxgalteriya, 1C, soliq hisobotlari', $2, $3, '3_5y', now()) returning id`,
    [USERS.workerB, r!.id, n!.id],
  );
  await loginAs(context, USERS.workerB);
  await page.goto(`/listing/${w!.id}`);
  await expect(page.getByText("Qidiruvda ko'rinadi")).toBeVisible();
  await expect(page.getByRole("link", { name: "E'lonni o'zgartirish" })).toBeVisible();
  expect(await bigBrandSurfaces(page)).toBe(0);
  // holat — kichik nuqtali yozuv, butun blok yashil chegara bilan o'ralmaydi
  const successBorders = await page.evaluate(() => {
    // token rangi brauzer hisoblagan ko'rinishda (5.0 tokenlari oklch da)
    const probe = document.createElement("span");
    probe.style.color = "var(--success)";
    document.body.append(probe);
    const success = getComputedStyle(probe).color;
    probe.remove();
    return Array.from(document.querySelectorAll<HTMLElement>("main *")).filter((el) => {
      const cs = getComputedStyle(el);
      return cs.borderTopStyle !== "none" && parseFloat(cs.borderTopWidth) > 0 && cs.borderTopColor === success;
    }).length;
  });
  expect(successBorders).toBe(0);
  // surat ham, kasb rasmi ham yo'q — faqat ikonka: "Kasb tasviri" yozuvi ma'nosiz
  await expect(page.getByText("Kasb tasviri")).toHaveCount(0);
});

test("ish beruvchini tasdiqlash o'chiq bo'lsa — Profilda «Ish beruvchini tasdiqlash» qatori yo'q; yoqilsa — bor (ega, 2026-12-01)", async ({ page, context }) => {
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  const row = page.locator("main a[href='/cabinet/verification']");
  // yig'ma «Boshqa sozlamalar» — faqat yopiq bo'lsa ochiladi (holati eslab qolinishi mumkin)
  const openMore = async () => {
    const toggle = page.locator("main [data-fold='more'] [data-fold-toggle]");
    if ((await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
    await expect(page.locator("main [data-cabinet-links]")).toBeVisible();
  };
  try {
    await sql("update public.app_settings set value = 'false'::jsonb where key = 'employer_verification_required'");
    await page.goto("/cabinet");
    await openMore();
    await expect(row).toHaveCount(0);
  } finally {
    await sql("update public.app_settings set value = 'true'::jsonb where key = 'employer_verification_required'");
  }
  await page.goto("/cabinet");
  await openMore();
  await expect(row).toHaveCount(1);
});

test("ish beruvchi rejimida «Profil» — ish beruvchi profili, ishchi e'loni bo'lsa ham (ega, 2026-12-02); ish izlovchida — rezyume", async ({ page, context }) => {
  // bir odamda ikkalasi: tugallangan ish beruvchi profili va ishchi e'loni (egada shunday — sinab ko'rgan)
  // keyingi spec'lar (compact-cards, detail-pages, employer-seeker-view) "Dilnoza opa" nomini kutadi — mavjud qator o'zgartirilmaydi
  await sql(
    `insert into public.employer_profiles (profile_id, employer_type, display_name, onboarding_completed_at) values ($1, 'person', 'Dilnoza opa', now())
     on conflict (profile_id) do update set onboarding_completed_at = coalesce(public.employer_profiles.onboarding_completed_at, now())`,
    [USERS.employer],
  );
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.employer]);
  // tasdiqlash o'chiq (prod'dagi kabi) — oldingi testlar yoqib qoldirishi mumkin, oxirida asl holatiga qaytariladi
  const [v] = await sql<{ value: unknown }>("select value from public.app_settings where key = 'employer_verification_required'");
  await sql("update public.app_settings set value = 'false'::jsonb where key = 'employer_verification_required'");
  const [n] = await sql<{ id: string }>("select id from public.profession_nodes where name_uz = 'Nonvoy' and selectable limit 1");
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  await sql(
    `insert into public.worker_profiles (profile_id, headline, about, region_id, profession_node_id, experience_level, onboarding_completed_at)
     values ($1, 'Nonvoy', 'Tandir noni', $2, $3, '6_12m', now())`,
    [USERS.employer, r!.id, n!.id],
  );
  try {
    await loginAs(context, USERS.employer);
    await asMode(context, "employer");
    await page.goto("/cabinet");
    // ishchi e'lonining raqami yo'qligi haqidagi eslatma — ish beruvchi rejimida ko'rinmaydi
    await expect(page.locator("[data-cabinet-phone-missing]")).toHaveCount(0);
    const edit = page.locator("[data-profile-card]").getByRole("link", { name: "Ismni o'zgartirish" });
    await expect(edit).toHaveAttribute("href", "/company/settings");
    await edit.click();
    await expect(page).toHaveURL(/\/company\/settings$/);
    await expect(page.getByRole("heading", { level: 1, name: "Ish beruvchi profili" })).toBeVisible();
    await expect(page.getByText("Ko'nikmalar")).toHaveCount(0);
    // tasdiqlash o'chiq (stendda ham, prod'da ham) — hujjat yuborish bo'limi yo'q
    await expect(page.getByRole("button", { name: "Tasdiqlashga yuborish" })).toHaveCount(0);
    // eski havola ham — ish beruvchi profiliga
    await page.goto("/profile/edit");
    await expect(page).toHaveURL(/\/company\/settings$/);
    // /profile — ish beruvchi kartasi, rezyume emas
    await page.goto("/profile");
    await expect(page.getByText("Ko'nikmalar")).toHaveCount(0);
    await expect(page.getByText("Tandir noni")).toHaveCount(0);

    // ish izlovchi rejimida — rezyume tahriri
    await asMode(context, "worker");
    await page.goto("/cabinet");
    await expect(page.locator("[data-profile-card]").getByRole("link", { name: "Ismni o'zgartirish" })).toHaveAttribute("href", "/profile/edit");
    await expect(page.locator("[data-cabinet-phone-missing]")).toBeVisible();
    await page.goto("/profile/edit");
    await expect(page).toHaveURL(/\/profile\/edit$/);
    await expect(page.getByRole("heading", { name: "Ko'nikmalar" })).toBeVisible();
  } finally {
    await sql("delete from public.worker_profiles where profile_id = $1", [USERS.employer]);
    await sql("update public.app_settings set value = $1::jsonb where key = 'employer_verification_required'", [JSON.stringify(v?.value ?? true)]);
  }
});
