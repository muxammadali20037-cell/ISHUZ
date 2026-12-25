import { expect, test } from "@playwright/test";
import { USERS, asGuest, asMode, loginAs, sql } from "../support";

/**
 * Bosh sahifa va navigatsiya. 2026-11-21 (ega: "kirgan zahoti chat"): bosh sahifa — chat (guided-chat.spec.ts); reklama
 * sahifasidagi qidiruv qatori va "Bo'limlar" tez yo'llari olib tashlandi — ularning testlari ham. Telegram kanal — kirgandan keyin
 * chiqadigan oynada (channel-prompt.spec).
 */

test("qidiruv sahifasi: qidiruv qatori → kompaniya nomi bo'yicha natija (matn kasbga aylanmasa ham)", async ({ page, context }) => {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  const [co] = await sql<{ id: string }>(
    `insert into public.companies (name, slug, verification_status) values ('Sarbon Savdo', 'sarbon-savdo-e2e', 'verified')
     on conflict (slug) do update set name = excluded.name returning id`,
  );
  await sql(
    `insert into public.vacancies (owner_profile_id, company_id, title, region_id, description, status, salary_from, salary_type, experience_min_months, published_at, expires_at)
     select $1, $2, 'Kassir', r.id, 'Do''konga kassir kerak, 9 dan 18 gacha', 'active', 4000000, 'monthly', 0, now(), now() + interval '10 days'
     from public.regions r where r.slug = 'tashkent_city'`,
    [USERS.employer, co!.id],
  );
  try {
    await asGuest(context);
    // 2026-11-21: bosh sahifa — chat; matnli qidiruv natijasi sahifasi o'z joyida
    await page.goto("/search?mode=jobs&q=Sarbon");
    const card = page.locator("main article").filter({ hasText: "Kassir" });
    await expect(card).toHaveCount(1);
    // kompaniya va haqiqiy "tasdiqlangan" belgisi; maosh davri bilan
    await expect(card.getByText("Sarbon Savdo")).toBeVisible();
    await expect(card.getByRole("img", { name: "Tasdiqlangan kompaniya" })).toBeVisible();
    await expect(card).toContainText("so'm/oy");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("«Sarbon»");
  } finally {
    await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
    await sql("delete from public.companies where slug = 'sarbon-savdo-e2e'");
  }
});

// 2026-11-20 (ega: "kirgandan keyin chatga kirsin"): kirgan foydalanuvchining "/" sahifasi — asosiy ekran (/chat);
// avvalgi kirgan bosh sahifa (qidiruv, "E'lonlarim", "Yangi ishlar", "Bo'limlar") endi ochilmaydi — uning ikki testi o'rniga
// simple-app.spec.ts ("kirgan foydalanuvchi: «/» → chat") tekshiradi. Mehmon bosh sahifasi testlari — shu faylda.

test("navigatsiya: mehmonda brend nomi va 'Kirish' ko'rinadi; faol bo'lim belgilanadi", async ({ page, context }) => {
  await asGuest(context);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/");
  await expect(page.getByRole("banner").getByText("topdim")).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "Kirish" })).toBeVisible();
  // 2026-11-21 (ega, master prompt): hamma uchun bir xil bo'limlar; 2026-11-23 (ega): boshida "Bosh sahifa"
  const nav = page.getByRole("navigation", { name: "Asosiy bo'limlar" }).last();
  const TABS = ["Bosh sahifa", "Qidiruv", "E'lonlarim", "Profil"];
  await expect(nav.getByRole("link")).toHaveText(TABS);
  // "/" — Bosh sahifa; suhbat — "Qidiruv" (/chat)
  await expect(nav.locator("a[aria-current='page']")).toHaveCount(1);
  await expect(nav.getByRole("link", { name: "Bosh sahifa" })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Qidiruv" }).click();
  await page.waitForURL(/\/chat$/);
  await expect(nav.getByRole("link", { name: "Qidiruv" })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Profil" }).click();
  await page.waitForURL(/\/cabinet$/);
  await expect(nav.getByRole("link", { name: "Profil" })).toHaveAttribute("aria-current", "page");
  await expect(nav.locator("a[aria-current='page']")).toHaveCount(1);
  // 360 px da yozuvlar sig'adi (kesilmaydi)
  for (const name of TABS) {
    const label = nav.getByRole("link", { name }).locator("span").first();
    expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), name).toBe(true);
  }
});

test("navigatsiya: kirgan foydalanuvchida 360 px da sarlavha sig'adi (gorizontal siljish yo'q)", async ({ page, context }) => {
  await loginAs(context, USERS.workerA);
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 780 });
    // 2026-11-23: kirgan foydalanuvchi ham "/" da — Bosh sahifa (avval /chat ga o'tardi)
    await page.goto("/");
    await expect(page.locator("main [data-start-home]")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${width}px`).toBeLessThanOrEqual(0);
    // 2026-11-20: xabarlar — sarlavhada (pastki menyuda 5 ta asosiy bo'lim, "Xabarlar" yo'q)
    await expect(page.getByRole("banner").getByRole("link", { name: "Xabarlar" })).toBeVisible();
    await expect(page.locator("nav.bottom-nav").getByRole("link", { name: "Xabarlar" })).toHaveCount(0);
    await expect(page.getByRole("banner").getByRole("link", { name: "Bildirishnomalar" })).toBeVisible();
  }
});

test("bosh sahifa kartalari: 360–1440 px da matn karta chetidan chiqmaydi (ikkala rejimda va rejim tanlanmaganda)", async ({ page, context }) => {
  await asGuest(context);
  const bad: string[] = [];
  const modes: ("worker" | "employer" | null)[] = [null, "worker", "employer"];
  for (const [mode, width] of modes.flatMap((m) => [360, 768, 1024, 1440].map((w) => [m, w] as const))) {
    await asGuest(context);
    if (mode) await asMode(context, mode);
    else await context.clearCookies({ name: "ib_mode" });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const over = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>("main ul > li > a, main ul > li > section, main ul > li a, main section button"))
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => `${(el.textContent ?? "").trim().slice(0, 30)} (+${el.scrollWidth - el.clientWidth}px)`),
    );
    bad.push(...over.map((o) => `${mode ?? "rejimsiz"} ${width}px: ${o}`));
  }
  expect(bad).toEqual([]);
});

test("bosh ekran (yangi dizayn, ega 2026-12-23 — C: ko'k blok, pasti A): «Sizga qanday ish / kasb egasi kerak?» va qidiruv → uchta qator → «E'lon berish»; 320–1280 px da sig'adi", async ({ page, context }) => {
  await asGuest(context);
  for (const mode of [null, "worker", "employer"] as const) {
    if (mode) await asMode(context, mode);
    else await context.clearCookies({ name: "ib_mode" });
    for (const width of [320, 360, 390, 412, 1280]) {
      const at = `${mode} ${width}px`;
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      const main = page.locator("main [data-start-chat]");
      const h1 = main.locator("h1");
      // ega (2026-12-25): ish beruvchiga «qanday kasb egasi», mehmon va ish izlovchiga «qanday ish»
      await expect(h1).toHaveText(mode === "employer" ? "Sizga qanday kasb egasi kerak?" : "Sizga qanday ish kerak?");
      // oqim bilan kelgan kontent ko'rinadigan bo'lgach o'lchanadi (avval yashirin nusxada turadi)
      await expect(main.locator("[data-guided-starts]")).toBeVisible();
      // tartib (2026-12-23): ko'k blokda sarlavha va qidiruv → uchta yo'nalish qatori → «E'lon berish»; tezkor bo'limlar yo'q
      const box = async (sel: string) => (await main.locator(sel).first().boundingBox())!;
      const [hb, sb, seek, hire, svc, post] = [
        await box("h1"),
        await box("form[data-home-search]"),
        await box("[data-role-card='seek']"),
        await box("[data-role-card='hire']"),
        await box("[data-role-card='service']"),
        await box("[data-home-post]"),
      ];
      expect(sb.y, at).toBeGreaterThan(hb.y + hb.height - 1);
      expect(seek.y, at).toBeGreaterThan(sb.y + sb.height - 1);
      // har yo'nalish — izohli qator; telefonda ustma-ust, kompyuterda yonma-yon
      if (width < 768) {
        expect(hire.y, at).toBeGreaterThan(seek.y + seek.height - 1);
        expect(svc.y, at).toBeGreaterThan(hire.y + hire.height - 1);
      } else {
        expect(Math.abs(hire.y - seek.y), at).toBeLessThan(2);
        expect(Math.abs(svc.y - seek.y), at).toBeLessThan(2);
      }
      expect(post.y, at).toBeGreaterThan(Math.max(seek.y + seek.height, hire.y + hire.height, svc.y + svc.height) - 1);
      // sarlavha va qidiruv — ko'k blokda (oq yozuv), yo'nalishlarda rangli plita yo'q
      const [heroBg, primaryColor] = await main.locator("[data-home-hero]").evaluate((el) => {
        const probe = document.createElement("span");
        probe.style.color = "var(--primary)";
        document.body.append(probe);
        const p = getComputedStyle(probe).color;
        probe.remove();
        return [getComputedStyle(el).backgroundColor, p];
      });
      expect(heroBg, at).toBe(primaryColor);
      await expect(main.locator("[data-guided-starts] [class*='bg-primary-soft'][aria-hidden]"), at).toHaveCount(0);
      await expect(main.locator("[data-home-quick], [data-home-place], [data-role-post], [data-service-post]")).toHaveCount(0);
      // har qatorda nomi va izohi bor; nomi so'z o'rtasida bo'linmaydi (eng uzun so'z — bitta qatorda sig'adi)
      for (const [sel, hint] of [
        ["[data-role-card='seek']", "Sizga mos ishlarni toping"],
        ["[data-role-card='hire']", "Ishchi toping yoki e'lon bering"],
        ["[data-role-card='service']", "Santexnik, elektrik, ta'mirlash va boshqalar"],
      ] as const) {
        await expect(main.locator(sel), at).toContainText(hint);
        const ok = await main.locator(`${sel} [data-tile-title]`).evaluate((el) => {
          const words = (el.textContent ?? "").split(/\s+/).filter(Boolean);
          const cs = getComputedStyle(el);
          const probe = document.createElement("span");
          Object.assign(probe.style, { whiteSpace: "nowrap", position: "absolute", visibility: "hidden", fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight, letterSpacing: cs.letterSpacing });
          document.body.append(probe);
          const widest = Math.max(...words.map((w) => ((probe.textContent = w), probe.getBoundingClientRect().width)));
          probe.remove();
          return widest <= el.getBoundingClientRect().width + 1;
        });
        expect(ok, `${at} ${sel}`).toBe(true);
      }
      // tanlangan rol — nomi ko'k va «Tanlangan» belgisi (to'ldirilgan ko'k karta yo'q — 2026-12-23); mehmonda hech biri
      await expect(main.locator("[data-role-card][data-selected]"), at).toHaveCount(mode ? 1 : 0);
      await expect(main.locator("[data-role-selected]"), at).toHaveCount(mode ? 1 : 0);
      if (mode) {
        const sel = `[data-role-card='${mode === "worker" ? "seek" : "hire"}']`;
        await expect(main.locator(`${sel} [data-role-selected]`), at).toHaveText("Tanlangan");
        const [color, ink, bg] = await main.locator(sel).evaluate((el) => {
          const probe = document.createElement("span");
          probe.style.color = "var(--primary-ink)";
          document.body.append(probe);
          const p = getComputedStyle(probe).color;
          probe.remove();
          return [getComputedStyle(el.querySelector("[data-tile-title]")!).color, p, getComputedStyle(el).backgroundColor];
        });
        expect(color, at).toBe(ink);
        expect(bg, at).toBe("rgba(0, 0, 0, 0)");
      }
      // bitta katta sariq «E'lon berish — bepul» (to'lov yoqilmagan): ish beruvchida — «Vakansiya joylash — bepul»
      await expect(main.locator("[data-home-post]"), at).toHaveText(mode === "employer" ? "Vakansiya joylash — bepul" : "E'lon berish — bepul");
      const [postBg, yellow] = await main.locator("[data-home-post]").evaluate((el) => {
        const probe = document.createElement("span");
        probe.style.color = "var(--highlight)";
        document.body.append(probe);
        const p = getComputedStyle(probe).color;
        probe.remove();
        return [getComputedStyle(el).backgroundColor, p];
      });
      expect(postBg, at).toBe(yellow);
      // salom va savol; namunaviy so'rov tugmalari yo'q (ega namunasi — faqat maydon)
      await expect(main.locator("[data-home-hello]"), at).toHaveText("Assalomu alaykum!");
      await expect(main.locator("[data-home-chip]"), at).toHaveCount(0);
      // bosish maydonlari ≥ 44 px
      for (const sel of ["[data-guided-start='jobs']", "[data-guided-start='workers']", "[data-role-card='service']", "[data-home-post]", "[data-home-submit]"])
        expect((await box(sel)).height, `${at} ${sel}`).toBeGreaterThanOrEqual(44);
      // AI maydoni (2026-12-19, ega: «kattaligi besunaqay»): doim bir qator — 56 px, qidirish tugmasi bilan bir balandlikda;
      // ko'rsatma qisqa va maydonga sig'adi
      const q = main.locator("[data-home-q]");
      await expect(q).toHaveAttribute("placeholder", "Masalan: " + (mode === "employer" ? "kassir" : "oshpaz"));
      const [qb, btn] = [await box("[data-home-q]"), await box("[data-home-submit]")];
      expect(Math.round(qb.height), at).toBe(56);
      expect(Math.abs(qb.y - btn.y), at).toBeLessThan(2);
      const hintFits = await q.evaluate((el: HTMLInputElement) => {
        const cs = getComputedStyle(el);
        const c = document.createElement("canvas").getContext("2d")!;
        c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        // matn maydoni = tashqi kenglik − chegara − ichki chekinish. clientWidth ishlatilmaydi: Chromium 159 <input> uchun
        // uni ichki chekinishsiz qaytaradi (224 px maydonda 156) — chekinish ikki marta ayirilib, sig'adigan matn "sig'maydi" chiqardi
        const inner = el.offsetWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        return c.measureText(el.placeholder).width <= inner + 1;
      });
      expect(hintFits, at).toBe(true);
      // pastdagi yozish maydoni bosh ekranda yo'q — ikkita matn maydoni bo'lmasin
      await expect(page.locator("#start-chat-text")).toBeHidden();
      // ortiqcha narsalar yo'q: misollar, hikoyalar, kanal qatori
      await expect(main.locator("[data-guided-example], [data-stories], [data-channel-row], [data-chat-choice]")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), at).toBeLessThanOrEqual(0);
    }
  }
});

test("Telegram kanal: chatda qator yo'q — kirgandan keyin oyna chiqadi (channel-prompt.spec)", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await page.goto("/");
  await expect(page.locator("main [data-start-chat]")).toBeVisible();
  await expect(page.locator("main [data-channel-row]")).toHaveCount(0);
});

test("bosh ekran kompyuterda keng (ega, 2026-11-23: «sahifa juda tor»), suhbat boshlangach — o'qish uchun tor ustun", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const root = page.locator("main [data-start-chat]");
  await expect(root.locator("[data-guided-starts]")).toBeVisible();
  expect((await root.boundingBox())!.width).toBeGreaterThan(1000);
  // AI maydoni bir qatorda: matn maydoni · yonida qidirish tugmasi (balandligi bir xil)
  const [q, b] = [await root.locator("[data-home-field]").boundingBox(), await root.locator("[data-home-submit]").boundingBox()];
  expect(b!.y).toBeGreaterThanOrEqual(q!.y);
  expect(b!.y + b!.height).toBeLessThanOrEqual(q!.y + q!.height + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await expect(page.locator("form[data-home-search][data-hydrated]")).toBeVisible();
  // AI maydoniga yozilgan gap — «Qidiruv» suhbatida, o'qish uchun tor ustunda
  await page.locator("[data-home-q]").fill("oshpaz");
  await page.locator("[data-home-submit]").click();
  await page.waitForURL((u) => new URL(u).pathname === "/chat");
  await expect(page.locator("[data-ai-you]").last()).toHaveText("Siz: oshpaz");
  expect((await page.locator("main [data-start-chat]").boundingBox())!.width).toBeLessThanOrEqual(672 + 1);
});

test("bosh sahifa e'lonlari (yangi dizayn, 2026-12-23 — A): «Yangi vakansiyalar» va «Hammasi», ixcham kartalar (rasmsiz, katta tugmalarsiz), bir xil balandlik, butun karta bosiladi", async ({ page, context }) => {
  const TITLE = "Nonvoyxonaga yordamchi (to'r sinovi)";
  const IMG = "https://example.invalid/listing-image.jpg";
  const [n] = await sql<{ id: string; category_id: string }>("select id, category_id from public.profession_nodes where name_uz = 'Nonvoy' and selectable limit 1");
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  const [v] = await sql<{ id: string; slug: string }>(
    `insert into public.vacancies (owner_profile_id, title, region_id, profession_node_id, category_id, description, status, salary_negotiable, published_at, expires_at)
     values ($1, $2, $3, $4, $5, 'Nonvoyxonaga yordamchi kerak, ish vaqti 7:00 dan 16:00 gacha', 'active', true, now(), now() + interval '10 days')
     returning id, slug`,
    [USERS.employer, TITLE, r!.id, n!.id, n!.category_id],
  );
  await sql("insert into public.listing_images (entity, entity_id, owner_profile_id, status, image_url, attempts) values ('vacancy', $1, $2, 'ready', $3, 1)", [v!.id, USERS.employer, IMG]);
  // yana ikkita rasmsiz e'lon (bir soat oldin) — to'rning birinchi qatori to'lsin
  const others = await sql<{ id: string }>(
    `insert into public.vacancies (owner_profile_id, title, region_id, profession_node_id, category_id, description, status, salary_negotiable, published_at, expires_at)
     select $1, t, $2, $3, $4, 'Nonvoyxonaga ishchi kerak, ish vaqti 7:00 dan 16:00 gacha', 'active', true, now() - interval '1 hour', now() + interval '10 days'
     from unnest(array['Tandir nonvoy (to''r sinovi)', 'Somsa ustasi (to''r sinovi)']) as t returning id`,
    [USERS.employer, r!.id, n!.id, n!.category_id],
  );
  try {
    await page.setViewportSize({ width: 1280, height: 900 });
    await asGuest(context);
    await asMode(context, "worker");
    await context.addCookies([{ name: "ib_intro_v", value: "1", url: "http://localhost:3300" }]);
    await page.goto("/");
    const grid = page.locator("main [data-guided-cards]").first();
    const cards = grid.locator("[data-ai-card]");
    await expect(cards.filter({ hasText: TITLE })).toHaveCount(1);
    expect(await cards.count()).toBeGreaterThanOrEqual(3);
    // sarlavha va «Hammasi» havolasi; kartalar ixcham — rasm, banner, «Bog'lanish»/«Batafsil» tugmalari yo'q
    await expect(page.locator("main [data-home-latest='jobs'] h2")).toHaveText("Yangi vakansiyalar");
    await expect(page.locator("main [data-home-all]")).toHaveText("Hammasi");
    await expect(cards.locator("[data-ai-card-thumb], img, figure")).toHaveCount(0);
    await expect(cards.filter({ hasText: TITLE }).locator("a")).toHaveCount(1);
    await expect(cards.first()).toHaveAttribute("data-compact-card", "true");
    const heights = await cards.evaluateAll((els) => els.slice(0, 3).map((e) => Math.round(e.getBoundingClientRect().height)));
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1);
    const card = cards.filter({ hasText: TITLE });
    // sichqoncha ustida — chegara ko'karadi (silliq)
    expect(await card.evaluate((e) => getComputedStyle(e).transitionProperty)).toContain("border-color");
    // kartaning istalgan joyi (bu yerda — joy qatori ustidan) e'lonni ochadi: sarlavha havolasi butun kartani qoplaydi
    const [cb, pb] = [await card.boundingBox(), await card.locator("[data-ai-card-place]").boundingBox()];
    await card.click({ position: { x: pb!.x - cb!.x + 40, y: pb!.y - cb!.y + pb!.height / 2 } });
    await expect(page).toHaveURL(new RegExp(`/jobs/${v!.slug}$`));
  } finally {
    await sql("delete from public.vacancies where id = any($1::uuid[])", [[v!.id, ...others.map((o) => o.id)]]);
  }
});

test("tezlik (2026-12-03): lug'at sahifa HTML'i ichida kelmaydi — alohida, bir yilga keshlanadigan fayl; bosh sahifa suhbat kodini yuklamaydi", async ({ page, context, request }) => {
  await asGuest(context);
  await asMode(context, "worker");
  const res = await page.goto("/");
  const html = (await res!.text()) ?? "";
  // faqat brauzer ishlatadigan matn (tanishuv) HTML'da yo'q, lug'at esa oldindan yuklanadi
  expect(html).not.toContain("Ish izlasangiz — shu tugmani bosing");
  const src = /<link rel="preload" href="(\/api\/i18n\/uz-[0-9a-f]{12}\.json)" as="fetch"/.exec(html)?.[1];
  expect(src, "lug'at oldindan yuklanadi").toBeTruthy();
  const dict = await request.get(src!);
  expect(dict.status()).toBe(200);
  expect(dict.headers()["cache-control"]).toContain("immutable");
  expect(dict.headers()["set-cookie"]).toBeUndefined();
  expect((await dict.json()) as Record<string, unknown>).toHaveProperty("easy");
  // eski versiya (yangilanishdan oldin ochilgan sahifa) — joriy lug'at, qisqa kesh; noto'g'ri nom — 404
  const old = await request.get("/api/i18n/uz-000000000000.json");
  expect(old.status()).toBe(200);
  expect(old.headers()["cache-control"]).not.toContain("immutable");
  expect((await request.get("/api/i18n/xx-000000000000.json")).status()).toBe(404);
  // sahifa jonlandi va matnlar o'z joyida (lug'at keldi)
  await expect(page.locator("form[data-home-search][data-hydrated]")).toBeVisible();
  await expect(page.locator("main [data-guided-start='jobs']")).toContainText("Ish kerak");
  // bosh sahifa suhbat (savol-javob) kodini yuklamaydi — sahifaning o'z skriptlari (HTML'dagi); keyin "Qidiruv" havolasi
  // oldindan yuklaydigan /chat bo'laklari hisobga olinmaydi (vaqtga bog'liq edi)
  const scripts = [...html.matchAll(/<script src="(\/_next\/static\/chunks\/[^"]+\.js)"/g)].map((m) => m[1]!);
  expect(scripts.length).toBeGreaterThan(3);
  const bodies = await Promise.all(scripts.map((u) => request.get(u).then((r) => r.text())));
  expect(bodies.some((b) => b.includes("data-guided-thread")), "suhbat kodi yuklanmagan").toBe(false);
});

test("bosh sahifa tepasi (ega, 2026-12-24: «A, B, C ni birlashtirib chiqar»): jonli e'lonlar qatori — jami soni, haqiqiy e'lonlar, bosilsa e'lon ochiladi", async ({ page, context }) => {
  const TITLE = "Choyxonaga ofitsiant (jonli qator sinovi)";
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  const [v] = await sql<{ id: string; slug: string }>(
    `insert into public.vacancies (owner_profile_id, title, region_id, description, status, salary_from, salary_type, published_at, expires_at)
     values ($1, $2, $3, 'Choyxonaga ofitsiant kerak, ish vaqti 10:00 dan 22:00 gacha', 'active', 4500000, 'monthly', now(), now() + interval '10 days')
     returning id, slug`,
    [USERS.employer, TITLE, r!.id],
  );
  try {
    await asGuest(context);
    await asMode(context, "worker");
    await context.addCookies([{ name: "ib_intro_v", value: "1", url: "http://localhost:3300" }]);
    await page.goto("/");
    const live = page.locator("[data-home-hero] [data-hero-live]");
    await expect(live).toContainText(/^Hozir \d+ ta vakansiya — har kuni yangilari/);
    // ro'yxat ikki marta (cheksiz surilish uchun) — ikkinchi nusxa ekran o'quvchidan va Tab'dan yashirin
    const item = live.locator("li:not([aria-hidden]) [data-hero-live-item]").filter({ hasText: TITLE });
    await expect(item).toHaveCount(1);
    await expect(item).toContainText("4.5 mln");
    await expect(live.locator("li[aria-hidden] a").first()).toHaveAttribute("tabindex", "-1");
    // qidiruv ostida, uchta qatordan oldin (ko'k blok ichida)
    const [sb, lb, rb] = [await page.locator("[data-home-search]").boundingBox(), await live.boundingBox(), await page.locator("[data-guided-starts]").boundingBox()];
    expect(lb!.y).toBeGreaterThan(sb!.y + sb!.height - 1);
    expect(rb!.y).toBeGreaterThan(lb!.y + lb!.height - 1);
    // «kamroq harakat» tanlanganda — qator surilmaydi (nusxasiz, qo'lda suriladi); bosilsa e'lon ochiladi
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await expect(live.locator("li[aria-hidden]")).toHaveCount(0);
    await expect(live.locator("ul")).not.toHaveClass(/hero-marquee/);
    await item.click();
    await expect(page).toHaveURL(new RegExp(`/jobs/${v!.slug}$`));
  } finally {
    await sql("delete from public.vacancies where id = $1", [v!.id]);
  }
});
