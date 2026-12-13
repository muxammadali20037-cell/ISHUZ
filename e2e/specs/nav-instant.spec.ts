import { expect, test } from "@playwright/test";
import { USERS, asGuest, asMode, loginAs, sql } from "../support";

/**
 * Ega (2026-11-16): "tugma bosilgach keyingi oynaga o'tishi sekin — tepada ko'k chiziq kutib turadi". Endi bosilgan zahoti
 * kontent o'rnida yangi sahifa skeleti, pastki menyuda bosilgan bo'lim darhol belgilanadi; server javobi kelgach — sahifa.
 * Sekin server (sovuq funksiya) taqlidi: oldindan yuklash o'chiriladi, navigatsiya javobi 1.5 s kechiktiriladi.
 */
test("sekin serverda ham: bosilgan zahoti yangi ekran skeleti va faol bo'lim; javob kelgach — haqiqiy sahifa", async ({ page, context }) => {
  // 2026-11-21: menyu — Qidiruv · E'lonlarim · Profil (ikkala rejimda bir xil)
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  // oldindan yuklash sahifa ochilishidan boshlab o'chiq (aks holda bosishgacha yuklanib ulgurib, o'tish shundoq ham oniy bo'ladi).
  // Pastki menyu bo'limlari to'liq oldindan yuklanadi (2026-12-04) — bunday so'rovda "next-router-prefetch" sarlavhasi yo'q,
  // shuning uchun bosishgacha barcha RSC so'rovlari to'xtatiladi, bosilgandan keyingisi — 1.5 s kechikadi
  let clicked = false;
  await page.route("**/*", async (route) => {
    const h = route.request().headers();
    if (h["rsc"] === "1" && (h["next-router-prefetch"] || !clicked)) return route.abort();
    if (h["rsc"] === "1") await new Promise((r) => setTimeout(r, 1500));
    return route.continue();
  });
  await page.goto("/cabinet");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  // sahifa ishga tushgach bosiladi (sarlavha serverdan keladi; skriptlar yuklanmasdan bosish — oddiy to'liq o'tish, bu test u haqda emas)
  await page.waitForLoadState("networkidle");
  const nav = page.locator("nav.bottom-nav");
  const t0 = Date.now();
  clicked = true;
  await nav.getByRole("link", { name: "E'lonlarim" }).click();
  // bosilgan bo'lim darhol belgilanadi (server kutilmaydi; 2026-12-13: surilish qo'shilgach bir muddat 0.25 s kechikkan edi)
  await expect(nav.getByRole("link", { name: "E'lonlarim" })).toHaveAttribute("aria-current", "page", { timeout: 150 });
  // eski sahifa ustida kutmaydi: 0.4 s ichida skelet (manzil hali o'zgarmagan)
  await expect(page.locator("[data-nav-instant]")).toBeVisible({ timeout: 400 });
  await expect(nav.getByRole("link", { name: "Qidiruv" })).not.toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Profil" })).not.toHaveAttribute("aria-current", "page");
  expect(Date.now() - t0).toBeLessThan(1200);
  expect(new URL(page.url()).pathname).toBe("/cabinet");
  // javob keldi — haqiqiy sahifa, qatlam yo'q
  await page.waitForURL(/\/cabinet\/elonlar$/);
  await expect(page.locator("[data-nav-instant]")).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "E'lonlarim" })).toHaveAttribute("aria-current", "page");
});

test("sahifa bo'lmagan havola (API, fayl) va havola ichidagi tugma — qatlam chiqmaydi", async ({ page, context }) => {
  await loginAs(context, USERS.workerA);
  await asMode(context, "worker");
  await page.goto("/cabinet");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.route("**/api/health", (route) => route.fulfill({ status: 204, body: "" }));
  await page.evaluate(() => {
    const a = document.createElement("a");
    a.href = "/api/health"; a.textContent = "api"; a.id = "zz-api"; a.style.cssText = "position:fixed;top:200px;left:20px;z-index:99;padding:20px;background:#fff";
    const b = document.createElement("a");
    b.href = "/saved"; b.id = "zz-card"; b.style.cssText = "position:fixed;top:300px;left:20px;z-index:99;padding:20px;background:#fff";
    const btn = document.createElement("button"); btn.type = "button"; btn.textContent = "ichki"; btn.addEventListener("click", (e) => e.preventDefault());
    b.appendChild(btn);
    document.body.append(a, b);
  });
  await page.locator("#zz-card button").click();
  await page.waitForTimeout(400);
  await expect(page.locator("[data-nav-instant]")).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe("/cabinet");
});

/**
 * Ega (2026-12-04): "avtodrom12 dagidek silliq va tez". Pastki menyu bo'limi oldindan to'liq yuklangan — bosilganda server
 * kutilmaydi; yangi sahifa kontenti yumshoq paydo bo'ladi (.route-in, faqat shaffoflik). Birinchi ochilishda animatsiya yo'q.
 */
test("menyu bo'limi oldindan yuklangan: bosilganda server kutilmaydi; bo'limdagi havola — kontent yumshoq paydo bo'ladi", async ({ page, context }) => {
  await loginAs(context, USERS.workerA);
  await asMode(context, "worker");
  await page.goto("/cabinet");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  // birinchi ochilish — server HTML darhol, animatsiyasiz
  await expect(page.locator("main.route-in")).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  // oldindan yuklash tugagan: endi E'lonlarim uchun server so'rovi bo'lmasligi kerak
  const navRequests: string[] = [];
  page.on("request", (r) => {
    const h = r.headers();
    const u = new URL(r.url());
    u.searchParams.delete("_rsc");
    // faqat bo'limning o'zi (ichidagi filtr havolalari ?holat=… — o'sha sahifaning oldindan yuklanishi, hisobga olinmaydi)
    if (h["rsc"] === "1" && u.pathname === "/cabinet/elonlar" && !u.search) navRequests.push(r.url());
  });
  await page.locator("nav.bottom-nav").getByRole("link", { name: "E'lonlarim" }).click();
  await page.waitForURL(/\/cabinet\/elonlar$/);
  expect(navRequests, "bo'lim keshdan ochiladi").toEqual([]);
  // pastki menyu bo'limi — yonga surilish (tab-motion.spec.ts), ustiga "so'nib paydo bo'lish" qo'shilmaydi
  await expect(page.locator("main.route-in")).toHaveCount(0);
  // bo'lim ichidagi oddiy havola (Profil → Saqlanganlar) — yangi kontent yumshoq paydo bo'ladi
  await page.locator("nav.bottom-nav").getByRole("link", { name: "Profil" }).click();
  await page.waitForURL(/\/cabinet$/);
  await page.waitForLoadState("networkidle");
  await page.locator("main a[href='/saved']").first().click();
  await page.waitForURL(/\/saved$/);
  await expect(page.locator("main.route-in")).toHaveCount(1);
  // animatsiya faqat shaffoflik: transform yo'q (ichidagi fixed panellar siljimaydi), oxirida to'liq ko'rinadi
  const anim = await page.locator("main.route-in").evaluate((el) => {
    const a = el.getAnimations()[0];
    const kf = (a?.effect as KeyframeEffect | undefined)?.getKeyframes() ?? [];
    return { props: kf.flatMap((k) => Object.keys(k).filter((p) => !["offset", "easing", "composite", "computedOffset"].includes(p))), getComputedStyleTransform: getComputedStyle(el).transform };
  });
  expect(anim.props.every((p) => p === "opacity")).toBe(true);
  expect(anim.getComputedStyleTransform).toBe("none");
  await expect(page.locator("main.route-in")).toHaveCSS("opacity", "1");
});

test("kamroq harakat tanlanganda: o'tishda animatsiya yo'q", async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await loginAs(context, USERS.workerA);
  await asMode(context, "worker");
  await page.goto("/cabinet");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.locator("main a[href='/saved']").first().click();
  await page.waitForURL(/\/saved$/);
  await expect(page.locator("main.route-in")).toHaveCSS("animation-name", "none");
});

/**
 * Ega (2026-12-04): "e'lon kartasini bosib ochishni tezlashtir". Kartani bosgan zahoti — server javobini kutmasdan — lavozim,
 * maosh va ish beruvchi sahifadagi o'rnida (kartadagi ma'lumot, nav-preview.tsx); javob kelgach haqiqiy sahifa xuddi shu
 * joyda. Ro'yxat sahifasi tinchiganda bitta e'lon sahifasining JS bo'laklarini oldindan yuklaydi — bu ko'rish hisoblanmaydi.
 */
test("e'lon kartasi: bosilgan zahoti lavozim va maosh; oldindan yuklash ko'rishlar soniga qo'shilmaydi", async ({ page, context }) => {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  const [v] = await sql<{ id: string; slug: string }>(
    `insert into public.vacancies (owner_profile_id, title, region_id, description, status, profession_node_id, salary_from, salary_to, salary_type, salary_negotiable, published_at, expires_at)
     values ($1, 'Oshpaz kerak (tezlik sinovi)', (select id from public.regions where slug = 'tashkent_city'), 'Sinov e''loni: ish joyi tavsifi, grafik va shartlar.',
             'active', (select id from public.profession_nodes where name_uz = 'Oshpaz' and selectable limit 1), 5000000, 7000000, 'monthly', false, now(), now() + interval '10 days')
     returning id, slug`,
    [USERS.employer],
  );
  try {
    await asGuest(context);
    await asMode(context, "worker");
    // sekin server taqlidi: bosilgandan keyingi so'rov 1.5 s kechikadi (oldindan yuklash — kechikmaydi)
    let clicked = false;
    await page.route("**/*", async (route) => {
      const u = new URL(route.request().url());
      if (clicked && route.request().headers()["rsc"] === "1" && u.pathname === `/jobs/${v!.slug}` && !u.searchParams.has("oldindan")) {
        await new Promise((r) => setTimeout(r, 1500));
      }
      return route.continue();
    });
    const warm = page.waitForRequest((r) => r.url().includes(`/jobs/${v!.slug}?oldindan=1`), { timeout: 15_000 });
    await page.goto("/search?mode=jobs&region=all&any=1");
    await warm;
    await page.waitForLoadState("networkidle");

    clicked = true;
    const t0 = Date.now();
    await page.locator(`main a[href='/jobs/${v!.slug}']`).first().click();
    const preview = page.locator("[data-nav-instant] [data-vacancy-preview]");
    await expect(preview).toContainText("Oshpaz kerak (tezlik sinovi)", { timeout: 400 });
    await expect(preview).toContainText(/5 000 000/);
    expect(Date.now() - t0).toBeLessThan(1200);
    expect(new URL(page.url()).pathname).toBe("/search");

    // javob keldi: haqiqiy sahifa, qatlam yo'q; kartadan kelingani uchun sahifa "so'nib-yonmaydi"
    await page.waitForURL(`**/jobs/${v!.slug}`);
    await expect(page.getByRole("heading", { level: 1, name: "Oshpaz kerak (tezlik sinovi)" })).toBeVisible();
    await expect(page.locator("[data-vacancy-preview]")).toHaveCount(0);
    await expect(page.locator("main.route-in")).toHaveCount(0);

    // oldindan yuklash ko'rish emas: bitta haqiqiy ochilish — bitta ko'rish
    await expect.poll(async () => (await sql<{ n: number }>("select views_count as n from public.vacancies where id = $1", [v!.id]))[0]!.n, { timeout: 5000 }).toBe(1);
  } finally {
    await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  }
});

/** Ishchi kartasi ham (2026-12-04, ega: "ishchi kartasini ham"): bosilgan zahoti kasb, ism va maosh — /listing/[id] dagi o'rnida */
test("ishchi kartasi: bosilgan zahoti kasb, ism va maosh; javob kelgach — haqiqiy e'lon", async ({ page, context }) => {
  type Row = { id: string; headline: string | null; custom_profession: string | null; profession_node_id: string | null; is_public: boolean; status: string; salary: number | null };
  const [before] = await sql<Row>(
    `select w.id, w.headline, w.custom_profession, w.profession_node_id, w.is_public, w.status::text as status, p.salary_expected as salary
     from public.worker_profiles w left join public.worker_preferences p on p.worker_id = w.id where w.profile_id = $1 and w.is_primary`,
    [USERS.workerA],
  );
  const [w] = await sql<{ id: string }>(
    `insert into public.worker_profiles (profile_id, headline, custom_profession, profession_node_id, region_id, category_id, experience_level, is_public, status, onboarding_completed_at)
     select $1, 'Elektrik', 'Elektrik', (select id from public.profession_nodes where name_uz = 'Elektrik' and selectable limit 1), r.id,
            (select id from public.categories limit 1), '3_5y', true, 'active', now() from public.regions r where r.slug = 'tashkent_city'
     on conflict (profile_id) where is_primary do update set headline = excluded.headline, custom_profession = excluded.custom_profession,
       profession_node_id = excluded.profession_node_id, is_public = true, status = 'active', onboarding_completed_at = now()
     returning id`,
    [USERS.workerA],
  );
  await sql(
    `insert into public.worker_preferences (worker_id, salary_expected) values ($1, 6500000)
     on conflict (worker_id) do update set salary_expected = excluded.salary_expected`,
    [w!.id],
  );
  try {
    await asGuest(context);
    await asMode(context, "employer");
    let clicked = false;
    await page.route("**/*", async (route) => {
      const u = new URL(route.request().url());
      if (clicked && route.request().headers()["rsc"] === "1" && u.pathname === `/listing/${w!.id}` && !u.searchParams.has("oldindan")) {
        await new Promise((r) => setTimeout(r, 1500));
      }
      return route.continue();
    });
    await page.goto("/search?mode=workers&region=all&any=1");
    await page.waitForLoadState("networkidle");

    clicked = true;
    await page.locator(`main a[href='/listing/${w!.id}']`).first().click();
    const preview = page.locator("[data-nav-instant] [data-listing-preview]");
    await expect(preview).toContainText("Elektrik", { timeout: 400 });
    await expect(preview).toContainText("Anvar A.");
    await expect(preview).toContainText(/6 500 000/);
    expect(new URL(page.url()).pathname).toBe("/search");

    await page.waitForURL(`**/listing/${w!.id}`);
    await expect(page.getByRole("heading", { level: 1, name: "Elektrik" })).toBeVisible();
    await expect(page.locator("[data-listing-preview]")).toHaveCount(0);
    await expect(page.locator("main.route-in")).toHaveCount(0);
  } finally {
    // avvalgi holat qaytariladi (boshqa testlarga ta'sir qilmasin)
    if (!before) await sql("delete from public.worker_profiles where id = $1", [w!.id]);
    else {
      await sql(
        "update public.worker_profiles set headline = $2, custom_profession = $3, profession_node_id = $4, is_public = $5, status = $6::public.worker_status where id = $1",
        [before.id, before.headline, before.custom_profession, before.profession_node_id, before.is_public, before.status],
      );
      await sql("update public.worker_preferences set salary_expected = $2 where worker_id = $1", [before.id, before.salary]);
    }
  }
});

/**
 * Nomzod kartasi (2026-12-04, ega: "nomzod kartalari"): ish beruvchi ro'yxatidan bosilgan zahoti ism, kasb, joy — /workers/[id] dagi
 * o'rnida. Ro'yxat sahifasi bitta nomzod sahifasini oldindan yuklaydi — bu ko'rish hisoblanmaydi (aks holda soatlik cheklov
 * tufayli ish beruvchining haqiqiy ochishi ham hisoblanmay qolardi).
 */
test("nomzod kartasi: bosilgan zahoti ism va kasb; oldindan yuklash ko'rish hisoblanmaydi", async ({ page, context }) => {
  const [hadEmployer] = await sql<{ n: number }>("select count(*)::int as n from public.employer_profiles where profile_id = $1", [USERS.employer]);
  await sql(
    `insert into public.employer_profiles (profile_id, employer_type, display_name, onboarding_completed_at)
     values ($1, 'person', 'Dilnoza opa', now()) on conflict (profile_id) do nothing`,
    [USERS.employer],
  );
  type Row = { id: string; headline: string | null; is_public: boolean; status: string; views: number };
  const [before] = await sql<Row>(
    "select id, headline, is_public, status::text as status, views_count as views from public.worker_profiles where profile_id = $1 and is_primary",
    [USERS.workerA],
  );
  const [w] = await sql<{ id: string }>(
    `insert into public.worker_profiles (profile_id, headline, region_id, category_id, experience_level, is_public, status, onboarding_completed_at)
     select $1, 'Elektrik (nomzod sinovi)', r.id, (select id from public.categories limit 1), '3_5y', true, 'active', now() from public.regions r where r.slug = 'tashkent_city'
     on conflict (profile_id) where is_primary do update set headline = excluded.headline, is_public = true, status = 'active', onboarding_completed_at = now()
     returning id`,
    [USERS.workerA],
  );
  await sql("update public.worker_profiles set views_count = 0 where id = $1", [w!.id]);
  await sql("delete from public.rate_limits where key like $1", [`wview:${USERS.employer}%`]);
  try {
    await loginAs(context, USERS.employer);
    await asMode(context, "employer");
    let clicked = false;
    await page.route("**/*", async (route) => {
      const u = new URL(route.request().url());
      if (clicked && route.request().headers()["rsc"] === "1" && u.pathname === `/workers/${w!.id}` && !u.searchParams.has("oldindan")) {
        await new Promise((r) => setTimeout(r, 1500));
      }
      return route.continue();
    });
    const link = page.locator(`main a[href^='/workers/${w!.id}']`).first();
    // ro'yxatda faqat shu nomzod oldindan yuklansin — u birinchi bo'lishi shart emas; kutilmasa ham test ma'nosi o'zgarmaydi
    await page.goto("/workers");
    await expect(link).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(3500);
    const viewsBefore = (await sql<{ n: number }>("select views_count as n from public.worker_profiles where id = $1", [w!.id]))[0]!.n;
    expect(viewsBefore, "oldindan yuklash ko'rish emas").toBe(0);

    clicked = true;
    await link.click();
    // bosilgan zahotigi qatlamda yoki (yuklanish qobig'i oldindan kelgan bo'lsa) loading.tsx da — ikkalasi ham kartadagi ma'lumot bilan
    const preview = page.locator("[data-candidate-preview]").first();
    await expect(preview).toContainText("Anvar A.", { timeout: 400 });
    await expect(preview).toContainText("Elektrik (nomzod sinovi)");
    await expect(page.locator("main header h1")).toHaveCount(0);

    await page.waitForURL(new RegExp(`/workers/${w!.id}`));
    await expect(page.getByRole("heading", { level: 1, name: "Anvar A." })).toBeVisible();
    await expect(page.locator("[data-candidate-preview]")).toHaveCount(0);
    await expect.poll(async () => (await sql<{ n: number }>("select views_count as n from public.worker_profiles where id = $1", [w!.id]))[0]!.n, { timeout: 5000 }).toBe(1);
  } finally {
    await sql("delete from public.rate_limits where key like $1", [`wview:${USERS.employer}%`]);
    if (!before) await sql("delete from public.worker_profiles where id = $1", [w!.id]);
    else
      await sql("update public.worker_profiles set headline = $2, is_public = $3, status = $4::public.worker_status, views_count = $5 where id = $1", [
        before.id,
        before.headline,
        before.is_public,
        before.status,
        before.views,
      ]);
    if (!hadEmployer?.n) await sql("delete from public.employer_profiles where profile_id = $1", [USERS.employer]);
  }
});
