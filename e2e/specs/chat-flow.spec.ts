import { expect, test, type Page } from "@playwright/test";
import { USERS, asGuest, asMode, homeSearch, loginAs } from "../support";

/**
 * Chat ketma-ketligi (ega, 2026-11-22): bo'sh ekranda ikki katta tugma — «Ish qidiryapman» / «Ishchi qidiryapman»; keyin kasb
 * (avval 3 tasi + «Hammasini ko'rish»; yozib ham bo'ladi) → viloyat (3 tasi + qolgani + qidiruv) → darhol mavjud e'lonlar
 * (avval 4 tasi, «Barchasini ko'rish»), ostida alohida: ish izlovchiga — o'zi haqida e'lon; ish beruvchiga — vakansiya joylash.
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

test("ish izlovchi: «Ish qidiryapman» → kasb (3 ta, yozib ham) → viloyat (3 ta, qidiruv) → darhol mavjud e'lonlar, ostida «E'lon berish»", async ({ page, context }) => {
  await asGuest(context);
  await context.clearCookies({ name: "ib_mode" });
  // 2026-12-03: "/" dagi tugmalar — bo'limga o'tish; kasb so'raydigan suhbat — «Qidiruv» (/chat) bo'sh holatidan
  await page.goto("/chat");
  // ega (2026-12-13): «Qidiruv» — ChatGPT kabi suhbat: yordamchining salomi va uchta tanlov, yozish maydoni pastda; bosh
  // sahifaning nusxasi (katta sarlavha, qidiruv formasi, eng yangi e'lonlar) yo'q
  const empty = page.locator("[data-guided-welcome]");
  await expect(empty.locator("[data-guided-ai='welcome']")).toContainText("Assalomu alaykum! Nima qidiryapsiz? Tanlang yoki pastda yozing.");
  await expect(empty.locator("[data-msg-time]")).toHaveText(/^\d{2}:\d{2}$/);
  await expect(empty.locator("[data-guided-start]")).toHaveCount(3);
  await expect(page.locator("form[data-hydrated] #start-chat-text")).toBeVisible();
  await expect(page.locator("form[data-home-search]")).toHaveCount(0);
  await expect(page.locator("[data-intro-open]")).toHaveCount(0);
  await empty.locator("[data-guided-start='jobs']").click();

  // kasb: savol, 3 ta tugma, "Hammasini ko'rish"; yozib ham bo'ladi (pastdagi maydon)
  const prof = page.locator("[data-guided-ai='ask-profession']");
  await expect(prof).toContainText("Kasbingiz qanday? Pastdan tanlang yoki yozing.");
  await expect(prof.locator("[data-guided-prof]")).toHaveCount(3);
  await expect(prof.locator("[data-choice-all]")).toContainText("Hammasini ko'rish");
  // 2026-12-12 (ega): ro'yxat ustida alohida qidiruv yo'q — kasb pastdagi yozish maydoniga yoziladi
  await expect(prof.locator("[data-choice-search]")).toHaveCount(0);
  await page.locator("#start-chat-text").fill("buxgalter");
  await page.locator("#start-chat-text").press("Enter");

  // viloyat: 3 tasi (Butun O'zbekiston birinchi); ro'yxatda yo'g'i — pastdagi yozish maydoniga yoziladi (2026-12-13, ega:
  // "2 ta qidiruv — tepadagini olib tashla, hamma joydan": ro'yxat ostida alohida qidiruv maydoni yo'q)
  const place = page.locator("[data-guided-ai='ask-place']");
  await expect(place.locator("[data-guided-place]")).toHaveCount(3);
  await expect(place.locator("[data-guided-place]").first()).toHaveAttribute("data-guided-place", "all");
  await expect(place.locator("[data-guided-place='samarkand']")).toHaveCount(0);
  await expect(page.locator("[data-start-chat] input[type='search']")).toHaveCount(0);
  await page.locator("#start-chat-text").fill("Samarqand");
  await page.locator("#start-chat-text").press("Enter");

  // 2026-12-12 (ega): oraliq «Endi nima qilamiz?» yo'q — darhol natija (e'lonlar yoki «topilmadi»), ostida alohida «E'lon berish»
  const res = page.locator("[data-guided-ai='results'], [data-guided-ai='none']").last();
  await expect(res).toBeVisible();
  await expect(page.locator("[data-guided-ai='next']")).toHaveCount(0);
  await expect(res.locator("[data-guided-summary]")).toContainText("Buxgalter");
  await expect(res.locator("[data-guided-summary]")).toContainText("Samarqand");
  await expect(res.locator("[data-guided-post-link='worker'], [data-quick-post='worker']")).toBeVisible();
  // rol tugma bilan tanlandi — rejim ham yozildi
  await expect.poll(async () => (await context.cookies()).find((c) => c.name === "ib_mode")?.value).toBe("worker");
});

test("ish izlovchi: «O'zim haqimda e'lon berish» — kasb va viloyat bilan, keyingi savol — ism", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await page.goto("/chat");
  await page.locator("[data-guided-start='jobs']").click();
  const prof = page.locator("[data-guided-ai='ask-profession']");
  // 2026-12-12 (ega): ro'yxat ustida alohida qidiruv yo'q — kasb pastdagi yozish maydoniga yoziladi
  await expect(prof.locator("[data-choice-search]")).toHaveCount(0);
  await page.locator("#start-chat-text").fill("buxgalter");
  await page.locator("#start-chat-text").press("Enter");
  const place = page.locator("[data-guided-ai='ask-place']");
  // «Hammasini ko'rish» — barcha viloyatlar
  await blurComposer(page);
  await place.locator("[data-choice-all]").click();
  await place.locator("[data-guided-place='samarkand']").click();
  await blurComposer(page);
  await page.locator("[data-guided-post-link='worker'], [data-quick-post='worker']").last().click();
  // kasb va viloyat qidiruvdan — so'ralmaydi; mehmonning ismi (2026-12-16: kasbga xos savollar — kartada, ixtiyoriy)
  await expect(page.locator("[data-guided-ai='post-name']")).toBeVisible();
  await expect(page.locator("[data-guided-ai='post-fin_soft']")).toHaveCount(0);
});

test("ish beruvchi: «Ishchi qidiryapman» → … → «Vakansiya joylash» — kasb bilan yordamchiga", async ({ page, context }) => {
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await page.goto("/chat");
  await page.locator("[data-guided-start='workers']").click();
  const prof = page.locator("[data-guided-ai='ask-profession']");
  await expect(prof).toContainText("Qanday ishchi kerak?");
  // 2026-12-12 (ega): ro'yxat ustida alohida qidiruv yo'q — kasb pastdagi yozish maydoniga yoziladi
  await expect(prof.locator("[data-choice-search]")).toHaveCount(0);
  await page.locator("#start-chat-text").fill("buxgalter");
  await page.locator("#start-chat-text").press("Enter");
  await page.locator("[data-guided-ai='ask-place'] [data-guided-place='all']").click();
  const res = page.locator("[data-guided-ai='results'], [data-guided-ai='none']").last();
  await expect(res).toBeVisible();
  await expect(res.locator("[data-guided-post-link='vacancy'], [data-quick-post='vacancy'] a, a[data-quick-post='vacancy']").first()).toHaveAttribute("href", /^\/post\/vacancy\?ai=1&q=Buxgalter$/);
});

test("«aynan qanday o'qituvchisiz?» — avval 3 tasi, «Hammasini ko'rish» bilan hammasi; alohida qidiruv yo'q — yozib javob beriladi", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await page.goto("/chat?post=new");
  const ask = page.locator("[data-guided-ai='post-profession']");
  await expect(ask).toBeVisible();
  // ega (2026-12-13, skrinshot): «Qanday ish qilasiz?» ostida ikkinchi qidiruv maydoni yo'q — faqat pastdagi yozish maydoni
  await expect(page.locator("form[data-hydrated] #start-chat-text")).toBeVisible();
  await expect(page.locator("[data-start-chat] input[type='search']")).toHaveCount(0);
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
  await expect(page.locator("[data-start-chat] input[type='search']")).toHaveCount(0);
  // ro'yxatda ko'rinmagani — yozib: keyingi savolga o'tiladi
  await page.locator("#start-chat-text").fill("Ingliz tili o'qituvchisi");
  await page.locator("#start-chat-text").press("Enter");
  await expect(page.locator("[data-guided-ai]").last()).not.toHaveAttribute("data-guided-ai", /^(post-which|post-profession|thinking)$/, { timeout: 20_000 });
});

test("e'lon niyati, rol shu suhbatda tanlanmagan — ikkala variant (rejimdan taxmin qilinmaydi)", async ({ page, context }) => {
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  // bosh sahifadagi qidiruv qatoridan (u yerdan suhbat /chat da davom etadi)
  await page.goto("/");
  await homeSearch(page, "e'lon joylamoqchiman");
  const post = page.locator("[data-guided-ai='post']");
  await expect(post.locator("[data-guided-post-to='worker']")).toBeVisible();
  await expect(post.locator("[data-guided-post-to='employer']")).toBeVisible();
});

test("video-tushuntirish: birinchi marta — kichik tugma (2026-12-15: sahifa oxirida; AI maydoni birinchi ekranda), bosilsa ochiladi, yopilsa eslab qolinadi", async ({ page, context }) => {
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
  // bosh ekran (yo'nalish kartalari, AI maydoni) baribir ekranda (2026-12-15: video — sahifa oxirida)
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

test("bosh sahifadagi bitta «E'lon berish» (2026-12-18): mehmonda — «Qidiruv»da so'raladi (o'zi haqida yoki xodim kerak)", async ({ page, context }) => {
  await asGuest(context);
  await context.clearCookies({ name: "ib_mode" });
  await page.goto("/");
  await page.locator("form[data-home-search][data-hydrated]").waitFor();
  const post = page.locator("main [data-home-post]");
  // 2026-12-19 (ega namunasi): katta sariq «+ E'lon berish — bepul» (to'lov yoqilmagan)
  await expect(post).toHaveText("E'lon berish — bepul");
  await post.click();
  await page.waitForURL((u) => new URL(u).pathname === "/chat");
  await expect(page.locator("[data-guided-ai='post']")).toBeVisible();
});

test("rol tanlangan (ega, 2026-12-15): bosh sahifada ikki yo'nalish kartasi; joriy roldagi «E'lon berish» so'ralmasdan o'z e'loniga; boshqa yo'nalish kartasi ham ishlaydi", async ({ page, context }) => {
  // ish izlovchi: «E'lon berish» → "O'zim haqimda" shu chatda (kasb so'raladi), "nima uchun?" savolisiz
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  await page.goto("/");
  // uchta plitka: Ish qidiryapman · Ishchi kerak · Xizmatlar (2026-12-18)
  await expect(page.locator("main [data-role-card]")).toHaveCount(3);
  await expect(page.locator("main [data-role-card='seek']")).toHaveAttribute("data-selected", "");
  await page.locator("form[data-home-search][data-hydrated]").waitFor();
  await page.locator("main [data-guided-start='post']").click();
  await page.waitForURL((u) => new URL(u).pathname === "/chat");
  await expect(page.locator("[data-guided-ai='post-profession']")).toBeVisible();
  await expect(page.locator("[data-ai-you]").last()).toHaveText(/E'lon berish/);
  await expect(page.locator("[data-guided-ai='post']")).toHaveCount(0);

  // ish beruvchi: «Vakansiya joylash» — to'g'ri vakansiya yordamchisi
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await page.goto("/");
  await expect(page.locator("main [data-role-card='hire']")).toHaveAttribute("data-selected", "");
  await expect(page.locator("main [data-guided-start='post']")).toHaveText("Vakansiya joylash — bepul");
  await page.locator("form[data-home-search][data-hydrated]").waitFor();
  await page.locator("main [data-guided-start='post']").click();
  await page.waitForURL(/\/post\/vacancy\?ai=1/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Qanday xodim kerak?");


  // "Qidiruv" (chat) bo'sh suhbatida ham shu uchta (ish beruvchida «Ishchi qidiryapman» birinchi)
  await page.goto("/chat");
  await expect(page.locator("[data-guided-empty] [data-guided-start]")).toHaveText([/^Ishchi qidiryapman/, /^Ish qidiryapman/, /^E'lon berish/]);
  await page.locator("[data-guided-empty] [data-guided-start='post']").click();
  await page.waitForURL(/\/post\/vacancy\?ai=1/);

  // ega (2026-12-15: «bitta bosishda ochilsin»; 2026-12-19: «hamma ishchilarni ko'rsatmasin, o'zim qidirganini ko'rsatsin»):
  // "/" da «Ish qidiryapman» / «Ishchi kerak» — boshqa rol: rejim yoziladi ("Siz … paneliga o'tdingiz" — ekranni to'smaydi)
  // va darhol «Qidiruv»: o'sha yo'nalishning savoli (kasb yoziladi), tepada — hamma e'lonlar va «E'lon joylash»
  const listOf = (mode: string) => (u: URL) => u.pathname === "/chat" && !!mode;
  const asked = async (mode: "jobs" | "workers") => {
    await expect(page.locator("[data-guided-ai]").last()).toHaveAttribute("data-guided-ai", "ask-profession", { timeout: 20_000 });
    await expect(page.locator("[data-chat-top-all]")).toHaveAttribute("data-chat-top-all", mode);
    // 2026-12-19 (ega): tepada sariq «E'lon berish» (ish beruvchida — «Vakansiya joylash»), bosh sahifadagi bilan bir xil;
    // pastga tushilsa ham yuqori panel ostida yopishib turadi
    const top = page.locator("[data-chat-top]");
    await expect(page.locator("[data-chat-top-post]")).toHaveText(mode === "workers" ? "Vakansiya joylash" : "E'lon berish");
    const [bg, yellow] = await page.locator("[data-chat-top-post]").evaluate((el) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--highlight)";
      document.body.append(probe);
      const p = getComputedStyle(probe).color;
      probe.remove();
      return [getComputedStyle(el).backgroundColor, p];
    });
    expect(bg).toBe(yellow);
    // past ekran (sahifa aylanadi): oxirigacha tushganda ham qator yuqori panel ostida
    const size = page.viewportSize()!;
    await page.setViewportSize({ width: size.width, height: 480 });
    // html'da scroll-behavior: smooth — bu yerda darhol (animatsiyasiz) tushiriladi
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
    const header = (await page.locator("header.glass-bar").boundingBox())!;
    // panel ostidagi 1 px chiziq ustiga tushishi mumkin
    await expect.poll(async () => Math.abs((await top.boundingBox())!.y - (header.y + header.height))).toBeLessThanOrEqual(1.5);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.setViewportSize(size);
  };
  await page.goto("/");
  await page.locator("form[data-home-search][data-hydrated]").waitFor();
  await expect(page.locator("[data-home-start]")).toHaveAttribute("data-home-start", "workers");
  await page.locator("main [data-guided-start='jobs']").click();
  const splash = page.locator("[data-role-splash='worker']");
  await expect(splash).toContainText("Siz ish izlovchi paneliga o'tdingiz");
  // yozuv bosishni to'smaydi (2026-12-15, ega: «qotmasin»)
  await expect(splash).toHaveCSS("pointer-events", "none");
  await page.waitForURL(listOf("jobs"));
  await asked("jobs");
  await expect.poll(async () => (await context.cookies()).find((c) => c.name === "ib_mode")?.value).toBe("worker");
  await expect(page.locator("[data-role-splash]")).toHaveCount(0, { timeout: 6_000 });
  // yozuv paytidagi o'lchov «Fikr» tugmasini ekrandan chiqarib yubormaydi
  const fab = page.locator("[data-feedback-fab]");
  if (await fab.count()) {
    const vh = page.viewportSize()!.height;
    const box = (await fab.boundingBox())!;
    expect(box.y, "«Fikr» tugmasi ekranda").toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(vh);
  }
  // o'zi turgan rol — darhol «Qidiruv» (rol o'zgarmaydi, yozuv yo'q)
  await page.goto("/");
  await page.locator("form[data-home-search][data-hydrated]").waitFor();
  await expect(page.locator("[data-home-start]")).toHaveAttribute("data-home-start", "jobs");
  await page.locator("main [data-guided-start='jobs']").click();
  await page.waitForURL(listOf("jobs"));
  await asked("jobs");
  await expect(page.locator("[data-role-splash]")).toHaveCount(0);
  // qaytib — «Ishchi kerak»: ish beruvchi paneli va «Qanday ishchi kerak?»
  await page.goto("/");
  await page.locator("form[data-home-search][data-hydrated]").waitFor();
  await page.locator("main [data-guided-start='workers']").click();
  await expect(page.locator("[data-role-splash='employer']")).toContainText("Siz ish beruvchi paneliga o'tdingiz");
  await page.waitForURL(listOf("workers"));
  await asked("workers");
  await expect.poll(async () => (await context.cookies()).find((c) => c.name === "ib_mode")?.value).toBe("employer");
  // tepadagi «Barcha ishchilar» — hamma ishchilar ro'yxati
  await page.locator("[data-chat-top-all]").click();
  await page.waitForURL((u) => u.pathname === "/search" && u.searchParams.get("mode") === "workers" && u.searchParams.get("any") === "1");
});

test("bosh ekrandagi AI maydoni (2026-12-15): kasb va viloyat bitta gapda → savolsiz natija; viloyat eslab qolinadi", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_place" });
  await page.goto("/");
  // hudud tanlash yo'q — matndan tushuniladi; yashirin qiymat — butun O'zbekiston
  await expect(page.locator("[data-home-place]")).toHaveCount(0);
  await expect(page.locator("form[data-home-search] input[name='region']")).toHaveValue("all");
  await homeSearch(page, "Samarqandda buxgalter");
  const res = page.locator("[data-guided-ai='results'], [data-guided-ai='none']").last();
  await expect(res).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("[data-guided-ai^='ask']")).toHaveCount(0);
  await expect(res.locator("[data-guided-summary]")).toContainText("Buxgalter");
  await expect(res.locator("[data-guided-summary]")).toContainText("Samarqand");
});

test("«Qanday ishchi kerak?» / «Kasbingiz qanday?» — ro'yxat, bir ustun: har tanlov alohida qator, oxirida «Hammasini ko'rish», alohida qidiruv yo'q", async ({ page, context }) => {
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await page.goto("/chat?start=workers");
  const prof = page.locator("[data-guided-ai='ask-profession']");
  await expect(prof).toContainText("Qanday ishchi kerak? Pastdan tanlang yoki yozing.");
  const list = prof.locator("[data-choice-list]");
  await expect(list).toBeVisible();
  // avvalgidek: «Hamma ishchilar» birinchi, jami 3 ta qator; keyin «Hammasini ko'rish» (ro'yxat ichida, oxirgi qator)
  const rows = list.locator("[data-guided-prof]");
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toHaveAttribute("data-guided-prof", "any");
  await expect(rows.first()).toHaveText("Hamma ishchilar");
  const all = list.locator("[data-choice-all]");
  await expect(all).toContainText("Hammasini ko'rish");
  // bir ustun: qatorlar bir xil kenglikda, bir-birining ostida
  const boxes = await rows.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ x: Math.round(r.x), w: Math.round(r.width), y: Math.round(r.y) })));
  expect(new Set(boxes.map((b) => b.x)).size).toBe(1);
  expect(new Set(boxes.map((b) => b.w)).size).toBe(1);
  expect(boxes[1]!.y).toBeGreaterThan(boxes[0]!.y);
  // ega (2026-12-12): "2 ta qidiruv oynasi bor — tepadagini olib tashla": ro'yxat ostida qidiruv yo'q, faqat pastdagi yozish maydoni
  await expect(prof.locator("[data-choice-search]")).toHaveCount(0);
  await expect(page.locator("#start-chat-text")).toBeVisible();
  // har qatorda belgi (kasb kategoriyasi; «Hamma ishchilar» — portfel)
  await expect(rows.first().locator("svg").first()).toBeVisible();
  // «Hammasini ko'rish» — ochiladi, qator bosilsa tanlanadi
  await all.click();
  expect(await rows.count()).toBeGreaterThan(3);
  await rows.nth(1).click();
  await expect(page.locator("[data-ai-you]").last()).not.toHaveText("Ishchi qidiryapman");

  // ish qidirishda ham — xuddi shunday
  await asMode(context, "worker");
  await page.goto("/chat?start=jobs&from=home");
  const jobs = page.locator("[data-guided-ai='ask-profession']").last();
  await expect(jobs.locator("[data-choice-list] [data-guided-prof]").first()).toHaveText("Hamma ishlar");
});

