import { expect, test, type Page } from "@playwright/test";
import { USERS, asGuest, asMode, homeSearch, loginAs, sql } from "../support";

/**
 * Chat ketma-ketligi (ega, 2026-11-22): bo'sh ekranda ikki katta tugma — «Ish qidiryapman» / «Ishchi qidiryapman»; keyin kasb
 * (avval 3 tasi + «Hammasini ko'rish» + qidiruv) → viloyat (3 tasi + qolgani + qidiruv) → «Endi nima qilamiz?»:
 * ish izlovchiga — mavjud e'lonlar yoki o'zi haqida e'lon; ish beruvchiga — mavjud ishchilar yoki vakansiya joylash.
 * Video-tushuntirish: birinchi marta ochiq, yopilsa — «Qanday ishlaydi?» qatori.
 */

async function blurComposer(page: Page) {
  await page.locator("#start-chat-text").blur();
}

/** Element foni berilgan CSS rangiga (masalan, "var(--primary)") teng — oklch qiymatlarini brauzerning o'zi solishtiradi */
function sameBg(el: Element, color: string): boolean {
  const probe = document.createElement("div");
  probe.style.backgroundColor = color;
  document.body.append(probe);
  const want = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return getComputedStyle(el).backgroundColor === want;
}

test("ish izlovchi: «Ish qidiryapman» → kasb (3 ta, qidiruv) → viloyat (3 ta, qidiruv) → «Endi nima qilamiz?» → mavjud e'lonlar", async ({ page, context }) => {
  await asGuest(context);
  await context.clearCookies({ name: "ib_mode" });
  // 2026-12-03: "/" dagi tugmalar — bo'limga o'tish; kasb so'raydigan suhbat — «Qidiruv» (/chat) bo'sh holatidan
  await page.goto("/chat");
  const empty = page.locator("[data-guided-empty]");
  await expect(empty.getByRole("heading", { level: 1 })).toHaveText("Ishingiz shu yerdan boshlanadi!");
  // video-tushuntirish ko'rilgan (cookie) — yig'ilgan qator (bosh ekranning pastida)
  await expect(empty.locator("[data-intro-open]")).toContainText("Qanday ishlaydi?");
  await expect(empty.locator("[data-guided-start]")).toHaveCount(3);
  await empty.locator("[data-guided-start='jobs']").click();

  // kasb: savol, 3 ta tugma, "Hammasini ko'rish", qidiruv
  const prof = page.locator("[data-guided-ai='ask-profession']");
  await expect(prof).toContainText("Kasbingiz qanday? Pastdan tanlang yoki yozing.");
  await expect(prof.locator("[data-guided-prof]")).toHaveCount(3);
  await expect(prof.locator("[data-choice-all]")).toContainText("Hammasini ko'rish");
  await prof.locator("[data-choice-search]").fill("buxg");
  await prof.locator("[data-guided-prof]", { hasText: "Buxgalter" }).first().click();

  // viloyat: 3 tasi (Butun O'zbekiston birinchi), qolgani — qidiruv bilan
  const place = page.locator("[data-guided-ai='ask-place']");
  await expect(place.locator("[data-guided-place]")).toHaveCount(3);
  await expect(place.locator("[data-guided-place]").first()).toHaveAttribute("data-guided-place", "all");
  await expect(place.locator("[data-guided-place='samarkand']")).toHaveCount(0);
  await place.locator("[data-choice-search]").fill("samar");
  await place.locator("[data-guided-place='samarkand']").click();

  // keyingi qadam: tanlov (darhol qidirilmaydi)
  const next = page.locator("[data-guided-ai='next']");
  await expect(next).toContainText("Endi nima qilamiz?");
  await expect(next.locator("[data-guided-summary]")).toContainText("Buxgalter");
  await expect(next.locator("[data-guided-summary]")).toContainText("Samarqand");
  await expect(page.locator("[data-guided-ai='results'], [data-guided-ai='none']")).toHaveCount(0);
  await expect(next.locator("[data-guided-next-to='post']")).toContainText("O'zim haqimda e'lon berish");
  await blurComposer(page);
  await next.locator("[data-guided-next-to='see']").click();
  await expect(page.locator("[data-guided-ai='results'], [data-guided-ai='none']").last()).toBeVisible();
  // rol tugma bilan tanlandi — rejim ham yozildi
  await expect.poll(async () => (await context.cookies()).find((c) => c.name === "ib_mode")?.value).toBe("worker");
});

test("ish izlovchi: «O'zim haqimda e'lon berish» — kasb va viloyat bilan, keyingi savol — ism", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await page.goto("/chat");
  await page.locator("[data-guided-start='jobs']").click();
  const prof = page.locator("[data-guided-ai='ask-profession']");
  await prof.locator("[data-choice-search]").fill("buxg");
  await prof.locator("[data-guided-prof]", { hasText: "Buxgalter" }).first().click();
  const place = page.locator("[data-guided-ai='ask-place']");
  await place.locator("[data-choice-search]").fill("samar");
  await place.locator("[data-guided-place='samarkand']").click();
  await blurComposer(page);
  await page.locator("[data-guided-next-to='post']").click();
  // buxgalter — kasbga xos savol: qaysi dasturlarni biladi (ega, 2026-11-24)
  const soft = page.locator("[data-guided-ai='post-fin_soft']");
  await expect(soft).toContainText("Qaysi dasturlarni bilasiz?");
  await soft.locator("[data-post-wx-fin_soft='both']").click();
  await expect(page.locator("[data-guided-ai='post-name']")).toBeVisible();
});

test("ish beruvchi: «Ishchi qidiryapman» → … → «Vakansiya joylash» — kasb bilan yordamchiga", async ({ page, context }) => {
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await page.goto("/chat");
  await page.locator("[data-guided-start='workers']").click();
  const prof = page.locator("[data-guided-ai='ask-profession']");
  await expect(prof).toContainText("Qanday ishchi kerak?");
  // 2026-12-11: ishchisi bor kasblar — rasmli kartalarda; boshqa kasb — «Boshqa kasbni qidirish» ostida (ishchi bo'lmasa — avvalgi tanlov)
  await expect(prof.locator("[data-worker-tiles], [data-choice-picker]").first()).toBeVisible();
  if (await prof.locator("[data-worker-tiles-more]").count()) await prof.locator("[data-worker-tiles-more]").click();
  await prof.locator("[data-choice-search]").fill("buxg");
  await prof.locator("[data-guided-prof]", { hasText: "Buxgalter" }).first().click();
  await page.locator("[data-guided-ai='ask-place'] [data-guided-place='all']").click();
  const next = page.locator("[data-guided-ai='next']");
  await expect(next.locator("[data-guided-next-to='see']")).toContainText("Mavjud ishchilarni ko'rish");
  await expect(next.locator("[data-guided-next-to='vacancy']")).toHaveAttribute("href", /^\/post\/vacancy\?ai=1&q=Buxgalter$/);
});

test("«aynan qanday o'qituvchisiz?» — avval 3 tasi, «Hammasini ko'rish» bilan hammasi, qidiruv bilan topiladi", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await page.goto("/chat?post=new");
  const ask = page.locator("[data-guided-ai='post-profession']");
  await expect(ask).toBeVisible();
  await page.locator("#start-chat-text").fill("o'qituvchiman");
  await page.locator("#start-chat-text").press("Enter");
  const which = page.locator("[data-guided-ai='post-which']");
  await expect(which.locator("[data-post-choice]")).toHaveCount(3);
  const total = Number((await which.locator("[data-choice-all]").innerText()).match(/(\d+)/)![1]);
  expect(total).toBeGreaterThan(3);
  await blurComposer(page);
  await which.locator("[data-choice-all]").click();
  await expect(which.locator("[data-post-choice]")).toHaveCount(total);
  await which.locator("[data-choice-all]").click();
  await which.locator("[data-choice-search]").fill("ingliz");
  await expect(which.locator("[data-post-choice]").first()).toContainText(/ingliz/i);
});

test("e'lon niyati, rol shu suhbatda tanlanmagan — ikkala variant (rejimdan taxmin qilinmaydi)", async ({ page, context }) => {
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await page.goto("/chat");
  await homeSearch(page, "e'lon joylamoqchiman");
  const post = page.locator("[data-guided-ai='post']");
  await expect(post.locator("[data-guided-post-to='worker']")).toBeVisible();
  await expect(post.locator("[data-guided-post-to='employer']")).toBeVisible();
});

test("video-tushuntirish: birinchi marta — sarlavha ostida kichik tugma (qidiruv birinchi ekranda), bosilsa ochiladi, yopilsa eslab qolinadi", async ({ page, context }) => {
  await asGuest(context);
  await context.clearCookies({ name: "ib_intro_v" });
  await page.goto("/");
  // ega, 2026-11-30: katta oyna birinchi ekranni egallamasin — yig'ilgan "▶ Qanday ishlaydi?" tugmasi, qidiruv ko'rinadi
  await expect(page.locator("[data-intro]")).toHaveCount(0);
  const chip = page.locator("[data-intro-open]");
  await expect(chip).toBeVisible();
  await expect(chip).toHaveAttribute("data-intro-pending", "");
  await expect(page.locator("[data-home-submit]")).toBeInViewport();
  await chip.click();
  const intro = page.locator("[data-intro]");
  await expect(intro).toBeVisible();
  await expect(intro.locator("[data-intro-ask]")).toBeVisible();
  await expect(intro.locator("[data-intro-caption]")).toHaveText("Assalomu alaykum! Biz sizni ko'rganimizdan mamnunmiz.");
  // ovoz (ega yuborgan, erkak ovozi) — ruxsat so'raladi: "Ha" / "Ovozsiz"; fayl joyida
  await expect(intro.locator("[data-intro-sound='on']")).toBeVisible();
  await expect(intro.locator("audio")).toHaveAttribute("src", "/audio/intro-uz.mp3");
  expect((await page.request.get("/audio/intro-uz.mp3")).status()).toBe(200);
  await intro.locator("[data-intro-sound='off']").click();
  await expect(intro).toHaveAttribute("data-intro-phase", "playing");
  await expect(intro.locator("[data-intro-caption]")).toHaveText("Bu — Ish topdim: bu yerda ish ham, ishchi ham topiladi.", { timeout: 8_000 });
  // bosh ekran (qidiruv qatori, tugmalar) baribir ekranda — video uning tepasida
  await expect(page.locator("[data-guided-start]")).toHaveCount(3);
  await expect(page.locator("form[data-home-search]")).toBeVisible();
  await intro.locator("[data-intro-close]").click();
  await expect(page.locator("[data-intro-open]")).toBeVisible();
  await expect(page.locator("[data-intro-pending]")).toHaveCount(0);
  expect((await context.cookies()).find((c) => c.name === "ib_intro_v")?.value).toBe("1");
  await page.reload();
  await expect(page.locator("[data-intro]")).toHaveCount(0);
  await expect(page.locator("[data-intro-open]")).toBeVisible();
});

test("bosh ekrandagi ko'k «E'lon berish» (2026-11-23, 2026-12-01): kimligi so'ralmaydi — ikkala variant; «O'zim haqimda» shu chatda", async ({ page, context }) => {
  await asGuest(context);
  await context.clearCookies({ name: "ib_mode" });
  await page.goto("/");
  const tile = page.locator("[data-guided-start='post']");
  await expect(tile).toHaveText("E'lon berish");
  // ega, 2026-12-01 ("A — oq, bitta ko'k"): asosiy amal — to'liq ko'k (--primary) tugma
  await expect(tile).toHaveAttribute("data-tile-look", "flat");
  expect(await tile.evaluate(sameBg, "var(--primary)")).toBe(true);
  await tile.click();
  await expect(page.locator("[data-ai-you]").last()).toHaveText(/E'lon berish/);
  const post = page.locator("[data-guided-ai='post']");
  await expect(post.locator("[data-guided-post-to='employer']")).toHaveAttribute("href", /^\/post\/vacancy\?ai=1/);
  await post.locator("[data-guided-post-to='worker']").click();
  await expect(page.locator("[data-guided-ai='post-profession']")).toBeVisible();
  // rejim taxmin qilinmadi va yozilmadi
  expect((await context.cookies()).find((c) => c.name === "ib_mode")).toBeUndefined();
});

test("rol tanlangan (ega, 2026-11-25, 2026-11-27, 2026-12-01): bosh sahifada ikkala oyna ham — oq kartalar, bitta ko'k «E'lon berish», ingichka; «E'lon berish» so'ralmasdan o'z e'loniga; boshqa rol tugmasi ham ishlaydi", async ({ page, context }) => {
  // ish izlovchi: ikkala oyna + "E'lon berish" → "O'zim haqimda" shu chatda (kasb so'raladi), "nima uchun?" savolisiz
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  await page.goto("/");
  const starts = page.locator("main [data-guided-start]");
  await expect(starts).toHaveText(["Ishchi qidiryapman", "Ish qidiryapman", "E'lon berish"]);
  // ranglar (ega, 2026-12-01 — "A — oq, bitta ko'k"): ikkala qidiruv — oq karta (--card), «E'lon berish» — to'liq ko'k (--primary);
  // ingichka (≤ 64 px), bosish maydoni ≥ 44 px
  const bgIs = (k: string, color: string) => page.locator(`main [data-guided-start='${k}']`).evaluate(sameBg, color);
  expect(await bgIs("workers", "var(--card)")).toBe(true);
  expect(await bgIs("jobs", "var(--card)")).toBe(true);
  expect(await bgIs("post", "var(--primary)")).toBe(true);
  // boundingBox() kutmaydi: gidratsiyada tugma qayta chizilsa CI'da null qaytgan — o'lcham barqaror bo'lguncha kutiladi
  for (const k of ["workers", "jobs", "post"]) {
    const tile = page.locator(`main [data-guided-start='${k}']`);
    await expect.poll(async () => (await tile.boundingBox())?.height ?? 0, { message: k }).toBeGreaterThanOrEqual(44);
    expect((await tile.boundingBox())!.height, k).toBeLessThanOrEqual(64);
  }
  await page.locator("form[data-home-search][data-hydrated]").waitFor();
  await page.locator("main [data-guided-start='post']").click();
  await page.waitForURL((u) => new URL(u).pathname === "/chat");
  await expect(page.locator("[data-guided-ai='post-profession']")).toBeVisible();
  await expect(page.locator("[data-ai-you]").last()).toHaveText(/E'lon berish/);
  await expect(page.locator("[data-guided-ai='post']")).toHaveCount(0);

  // ish beruvchi: o'sha uchta → "E'lon berish" — to'g'ri vakansiya yordamchisi
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await page.goto("/");
  await expect(starts).toHaveText(["Ishchi qidiryapman", "Ish qidiryapman", "E'lon berish"]);
  await page.locator("form[data-home-search][data-hydrated]").waitFor();
  await page.locator("main [data-guided-start='post']").click();
  await page.waitForURL(/\/post\/vacancy\?ai=1/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Qanday xodim kerak?");

  // "Qidiruv" (chat) bo'sh holatidagi bosh ekranda ham shunday
  await page.goto("/chat");
  await expect(page.locator("[data-guided-empty] [data-guided-start]")).toHaveText(["Ishchi qidiryapman", "Ish qidiryapman", "E'lon berish"]);
  await page.locator("[data-guided-empty] [data-guided-start='post']").click();
  await page.waitForURL(/\/post\/vacancy\?ai=1/);

  // ega (2026-12-03): "/" da «Ish qidiryapman» / «Ishchi qidiryapman» — bo'limga o'tish, Profildagi rol almashtirishdek:
  // boshqa bo'lim — "Siz … paneliga o'tdingiz", rejim yoziladi, bosh sahifa o'sha rolda; o'zi turgan bo'lim — barcha e'lonlar
  await page.goto("/");
  await page.locator("form[data-home-search][data-hydrated]").waitFor();
  await expect(page.locator("[data-home-start]")).toHaveAttribute("data-home-start", "workers");
  await page.locator("main [data-guided-start='jobs']").click();
  await expect(page.locator("[data-role-splash='worker']")).toContainText("Siz ish izlovchi paneliga o'tdingiz");
  await expect(page.locator("[data-home-start]")).toHaveAttribute("data-home-start", "jobs");
  expect(new URL(page.url()).pathname).toBe("/");
  await expect(page.locator("[data-ai-you]")).toHaveCount(0);
  await expect.poll(async () => (await context.cookies()).find((c) => c.name === "ib_mode")?.value).toBe("worker");
  await page.waitForTimeout(800);
  await page.locator("[data-role-splash]").click();
  await expect(page.locator("[data-role-splash]")).toHaveCount(0);
  // butun ekranli yozuv paytidagi o'lchov «Fikr» tugmasini ekrandan chiqarib yubormaydi
  const fab = page.locator("[data-feedback-fab]");
  if (await fab.count()) {
    const vh = page.viewportSize()!.height;
    const box = (await fab.boundingBox())!;
    expect(box.y, "«Fikr» tugmasi ekranda").toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(vh);
  }
  // o'zi turgan bo'lim — barcha vakansiyalar ro'yxati (suhbat emas, rol o'zgarmaydi)
  await page.locator("main [data-guided-start='jobs']").click();
  await page.waitForURL((u) => new URL(u).pathname === "/search" && new URL(u).searchParams.get("mode") === "jobs");
  await expect(page.locator("[data-role-splash]")).toHaveCount(0);
  // qaytib — «Ishchi qidiryapman»: ish beruvchi paneli
  await page.goto("/");
  await page.locator("form[data-home-search][data-hydrated]").waitFor();
  await page.locator("main [data-guided-start='workers']").click();
  await expect(page.locator("[data-role-splash='employer']")).toContainText("Siz ish beruvchi paneliga o'tdingiz");
  await expect(page.locator("[data-home-start]")).toHaveAttribute("data-home-start", "workers");
  await expect.poll(async () => (await context.cookies()).find((c) => c.name === "ib_mode")?.value).toBe("employer");
});

test("bosh ekrandagi qidiruv qatori: kasb + tanlangan viloyat → savolsiz natija; viloyat eslab qolinadi", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_place" });
  await page.goto("/");
  await expect(page.locator("[data-home-place]")).toHaveValue("all");
  await homeSearch(page, "buxgalter", "samarkand");
  const res = page.locator("[data-guided-ai='results'], [data-guided-ai='none']").last();
  await expect(res).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("[data-guided-ai^='ask']")).toHaveCount(0);
  await expect(res.locator("[data-guided-summary]")).toContainText("Buxgalter");
  await expect(res.locator("[data-guided-summary]")).toContainText("Samarqand");
  // yangi suhbat — qatorda eslab qolingan viloyat
  await page.locator("#start-chat-text").blur();
  await page.locator("[data-guided-new]").click();
  await expect(page.locator("[data-home-place]")).toHaveValue("samarkand");
});

test("ish beruvchi: «Qanday ishchi kerak?» — «Hamma ishchilar · N ta» va hozir ishchisi BOR kasblar rasmli kartalarda (soni bilan)", async ({ page, context }) => {
  // namuna ishchi e'lonlari: 2 ta sotuvchi, 1 ta oshpaz
  const seed = [["Aziza", "Sotuvchi"], ["Bekzod", "Sotuvchi"], ["Charos", "Oshpaz"]] as const;
  const ids = seed.map((_, i) => `7e2e0000-0000-4000-8000-0000000012b${i}`);
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  for (const [i, [who, prof]] of seed.entries()) {
    const [n] = await sql<{ id: string; category_id: string }>("select id, category_id from public.profession_nodes where name_uz = $1 and selectable limit 1", [prof]);
    await sql(`insert into auth.users (id, phone, phone_confirmed_at, raw_user_meta_data) values ($1, $2, now(), json_build_object('first_name', $3::text)) on conflict (id) do nothing`, [ids[i], `+99890777120${i}`, who]);
    await sql("delete from public.worker_profiles where profile_id = $1", [ids[i]]);
    await sql(
      `insert into public.worker_profiles (profile_id, headline, about, region_id, profession_node_id, category_id, experience_level, onboarding_completed_at, is_public)
       values ($1, $2, 'Ishga tayyorman', $3, $4, $5, '1_2y', now(), true)`,
      [ids[i], prof, r!.id, n!.id, n!.category_id],
    );
  }
  try {
    await loginAs(context, USERS.employer);
    await asMode(context, "employer");
    // ko'rinadigan ishchi e'lonlari — simple_search_workers shartlari bilan
    const VISIBLE = "w.is_public and w.onboarding_completed_at is not null and w.status <> 'not_looking' and not pf.is_blocked";
    const total = (await sql<{ n: string }>(`select count(*)::text as n from public.worker_profiles w join public.profiles pf on pf.id = w.profile_id where ${VISIBLE}`))[0]!.n;
    const top = (
      await sql<{ name: string; n: string }>(
        `select p.name_uz as name, count(*)::text as n from public.worker_profiles w join public.profiles pf on pf.id = w.profile_id
         join public.profession_nodes p on p.id = w.profession_node_id where ${VISIBLE} group by p.name_uz order by count(*) desc, p.name_uz limit 1`,
      )
    )[0]!;
    await page.goto("/chat?start=workers");
    const prof = page.locator("[data-guided-ai='ask-profession']");
    await expect(prof).toContainText("Qanday ishchi kerak?");
    await expect(prof).not.toContainText("Pastdan tanlang");
    const all = prof.locator("[data-guided-prof='any']");
    await expect(all).toContainText("Hamma ishchilar");
    await expect(all).toContainText(`${total} ta`);
    const tiles = prof.locator("[data-worker-tiles] li [data-guided-prof]");
    expect(await tiles.count()).toBeGreaterThan(0);
    expect(await tiles.count()).toBeLessThanOrEqual(8);
    await expect(tiles.first()).toContainText(top.name);
    await expect(tiles.first()).toContainText(`${top.n} ta ishchi`);
    // ikkinchi qidiruv qatori yo'q — faqat pastdagi yozish maydoni; «Boshqa kasbni qidirish» bosilsa — qidiruv
    await expect(prof.locator("[data-choice-search]")).toHaveCount(0);
    // kartani bosish — o'sha kasb bo'yicha davom etadi
    await tiles.first().click();
    await expect(page.locator("[data-ai-you]").last()).toContainText(top.name);
    await expect(page.locator("[data-guided-ai='ask-place'], [data-guided-ai='next'], [data-guided-ai='results']").last()).toBeVisible({ timeout: 20_000 });
  } finally {
    await sql("delete from public.worker_profiles where profile_id = any($1)", [ids]);
  }
});

