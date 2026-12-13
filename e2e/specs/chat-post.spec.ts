import { expect, test, type Page } from "@playwright/test";
import { USERS, asGuest, asMode, chatSend, loginAs, sql } from "../support";

/**
 * 3-bosqich (master prompt; ega, 2026-11-21: "kasb, viloyat, ism, tajriba — tajriba bormi degan joyiga yozsin; raqamingizni
 * to'lagan deyilmasin"): ishchi e'loni chatning o'zida — savollar bittadan (kasb yoziladi, viloyat — tugmalar, ism yoziladi,
 * tajriba — yoziladi yoki tugma, telefon — yoziladi, majburiy), keyin tayyor e'lon kartasi, "Joylash" va uning ostida rozilik
 * yozuvi (to'lov haqida so'z yo'q). Mehmon — bir marta kirib qaytadi va e'lon o'zi joylanadi (0106: boshqa brauzerda ham).
 * Vakansiya — alohida ekran.
 */

test.use({ serviceWorkers: "block" });

test.afterEach(async () => {
  await sql("delete from public.guest_post_handoffs");
  await sql("delete from public.worker_listing_phones where worker_id in (select id from public.worker_profiles where profile_id = $1)", [USERS.workerB]);
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerB]);
  await sql("update public.profiles set first_name = 'Botir', last_name = 'Boboyev' where id = $1", [USERS.workerB]);
});

const box = (page: Page) => page.locator("form[data-hydrated] #start-chat-text");
const lastAi = (page: Page) => page.locator("[data-guided-ai]").last();
/** birinchi xabar — bosh ekrandagi qidiruv qatoridan (2026-11-23), keyingilari — yozish maydonidan */
const send = chatSend;
const settled = (page: Page) => expect(page.locator("[data-guided-ai='thinking'], [data-guided-ai='searching']")).toHaveCount(0, { timeout: 20_000 });

test("kirgan ish izlovchi: «o'zim haqimda e'lon» → kasb → viloyat → tajriba (yozib) → telefon → karta, «Joylash» va rozilik → joylandi", async ({ page, context }) => {
  test.setTimeout(90_000);
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerB]);
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_place" });
  await page.goto("/chat");

  await send(page, "O'zim haqimda e'lon bermoqchiman");
  await settled(page);
  // alohida ekranga o'tmaydi — shu chatda, bittadan savol
  await expect(page).toHaveURL(/\/chat$/);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-profession");
  await expect(lastAi(page)).toContainText("O'zingiz haqingizda e'lonni shu yerda tayyorlaymiz");
  await expect(lastAi(page)).toContainText("Qanday ish qilasiz? Kasbingizni yozing");

  // tushunilmagan so'z — yozilganidek qaytariladi va yana so'raladi
  await send(page, "Qwertyzx");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-profession");
  await expect(lastAi(page)).toContainText("«Qwertyzx» degan kasbni tushunmadim.");

  await send(page, "oshpaz");
  await settled(page);
  // oshpaz — kasbga xos savol (ega, 2026-11-24: "hamma kasblardan aniq"): qayerda ishlamoqchi (tugma); sanitar daftarcha
  // so'ralmaydi (ega, 2026-11-27: "daftarchani nima keragi bor — olib tashla")
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-venue");
  await expect(lastAi(page)).toContainText("Qayerda ishlamoqchisiz?");
  await lastAi(page).locator("[data-post-wx-venue='restaurant']").click();
  await settled(page);
  // viloyat — tugmalar (yozilmaydi)
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-region");
  await expect(lastAi(page)).toContainText("Qaysi viloyatda ishlamoqchisiz? Pastdan tanlang yoki yozing.");
  await page.locator("[data-post-region]", { hasText: "Toshkent shahri" }).click();
  await settled(page);
  // ism hisobda bor (Botir) — so'ralmaydi; jinsi (tugma) va yoshi (yoziladi) — e'londa birinchi band (ega, 2026-11-24 auditi)
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-gender");
  await expect(lastAi(page)).toContainText("Siz erkakmisiz yoki ayol?");
  await lastAi(page).locator("[data-post-gender='male']").click();
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-age");
  await expect(box(page)).toHaveAttribute("inputmode", "numeric");
  await send(page, "yoshim ko'p");
  await expect(lastAi(page)).toContainText("Yoshingizni raqam bilan yozing");
  await send(page, "28");
  await settled(page);
  // tajriba — yoziladi
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-experience");
  await expect(lastAi(page)).toContainText("Tajribangiz bormi?");
  await expect(lastAi(page).locator("[data-post-exp]")).toHaveCount(4);
  await send(page, "bilmadim");
  await expect(lastAi(page)).toContainText("Tushunmadim. Necha yil ishlaganingizni yozing");
  await send(page, "2 yil");
  await settled(page);
  // izoh (ega, 2026-11-22): tayyor variant belgilanadi va/yoki pastda yoziladi — e'longa ✅ ro'yxat bo'lib tushadi
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-note");
  await expect(lastAi(page)).toContainText("Qo'shimcha izoh bormi?");
  await expect(box(page)).toHaveAttribute("placeholder", /mashinam bor/);
  await expect(lastAi(page).locator("[data-post-notes-done]")).toBeDisabled();
  await lastAi(page).locator("[data-post-note='car']").click();
  await expect(lastAi(page).locator("[data-post-note='car']")).toHaveAttribute("aria-pressed", "true");
  await send(page, "tungi smenada ham ishlayman, rus tilini bilaman");
  await settled(page);
  // "Siz:" qatorida — e'longa tushadigan bandlar (belgilangani ham, yozilgani ham)
  await expect(page.locator("[data-ai-you]").last()).toHaveText("Siz: O'z mashinam bor, Tungi smenada ham ishlayman, Rus tilini bilaman");
  // telefon — yoziladi, majburiy; chala bo'lsa — qayta. Pastdagi yozuv har savolga mos (ega: "har bitta so'rovda o'zgarsin")
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-phone");
  await expect(box(page)).toHaveAttribute("placeholder", "Masalan: 90 123 45 67");
  await expect(box(page)).toHaveAttribute("inputmode", "tel");
  await send(page, "90 123");
  await expect(lastAi(page)).toContainText("Raqam to'liq emas.");
  await send(page, "90 123 45 67");
  await settled(page);

  // tayyor karta: kasb, ism, joy, matn, yopiq raqam; "Joylash" va ostida rozilik (to'lov haqida so'z yo'q)
  const preview = lastAi(page);
  await expect(preview).toHaveAttribute("data-guided-ai", "post-preview");
  const card = preview.locator("[data-post-card]");
  await expect(card).toContainText("Oshpaz");
  await expect(card).toContainText("Botir B.");
  await expect(card).toContainText("Toshkent shahri");
  await expect(card).toContainText("Oshpaz sifatida ish qidiryapman. Tajribam — 1–3 yil. Hudud: Toshkent shahri.");
  await expect(card.locator("[data-notes-list] li")).toHaveText(["Erkak, 28 yosh", "Restoranda ishlamoqchiman", "O'z mashinam bor", "Tungi smenada ham ishlayman", "Rus tilini bilaman"]);
  await expect(card.locator("[data-post-phone]")).toHaveText("+998 90 ••• •• 67");
  await expect(preview.locator("[data-post-publish]")).toHaveText("Joylash");
  const consent = preview.locator("[data-post-consent]");
  await expect(consent).toHaveText("«Joylash»ni bossangiz, e'loningiz va telefon raqamingiz ish beruvchilarga ko'rsatilishiga rozilik bildirasiz.");
  await expect(consent).not.toContainText(/to'la/i);
  // rozilik yozuvi — tugma ostida
  expect((await consent.boundingBox())!.y).toBeGreaterThan((await preview.locator("[data-post-publish]").boundingBox())!.y);
  await expect(preview.locator("[data-post-login-note]")).toHaveCount(0);

  await preview.locator("[data-post-publish]").click();
  const done = page.locator("[data-guided-ai='post-done']");
  await expect(done).toContainText("Tabriklaymiz! E'loningiz joylandi", { timeout: 30_000 });
  await expect(done.getByRole("link", { name: "E'lonlarim" })).toHaveAttribute("href", "/cabinet/elonlar");
  await expect(page.locator("[data-post-publish]")).toHaveCount(0);

  const [w] = await sql<{ name: string; experience_level: string; is_public: boolean }>(
    `select n.name_uz as name, w.experience_level::text as experience_level, w.is_public
       from public.worker_profiles w join public.profession_nodes n on n.id = w.profession_node_id where w.profile_id = $1`,
    [USERS.workerB],
  );
  expect(w).toMatchObject({ name: "Oshpaz", is_public: true });
  const phones = await sql<{ phone: string }>("select phone from public.worker_listing_phones where worker_id in (select id from public.worker_profiles where profile_id = $1)", [USERS.workerB]);
  expect(phones.map((p) => p.phone)).toContain("+998901234567");
  const [wp] = await sql<{ about: string }>("select about from public.worker_profiles where profile_id = $1", [USERS.workerB]);
  expect(wp!.about).toMatch(/\n\n✅ Erkak, 28 yosh\n✅ Restoranda ishlamoqchiman\n✅ O'z mashinam bor\n✅ Tungi smenada ham ishlayman\n✅ Rus tilini bilaman$/);
});

test("kasbga qarab savol (ega, 2026-11-24: «ishchiga ham»): «C toifa haydovchiman» — toifa so'ralmaydi, mashina — tugma; usta — asboblar (yozib javob); e'londa ✅", async ({ page, context }) => {
  test.setTimeout(90_000);
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerB]);
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_place" });
  await page.goto("/chat");
  await send(page, "O'zim haqimda e'lon bermoqchiman");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-profession");
  await send(page, "C toifa haydovchiman");
  await settled(page);
  // guvohnoma toifasi gapda aytildi — so'ralmaydi; kasbdan keyin darhol: "Shaxsiy mashinangiz bormi?"
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-car");
  await expect(lastAi(page)).toContainText("Shaxsiy mashinangiz bormi?");
  await expect(box(page)).toHaveAttribute("placeholder", "Ha yoki yo'q");
  await lastAi(page).locator("[data-post-wx-car='yes']").click();
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-region");
  await page.locator("[data-post-region]", { hasText: "Toshkent shahri" }).click();
  await settled(page);
  // jinsi — yozib ham ("erkak"), yoshi — tug'ilgan yil bilan ham
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-gender");
  await send(page, "erkak");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-age");
  await send(page, String(new Date().getFullYear() - 35));
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-experience");
  await lastAi(page).locator("[data-post-exp='3plus']").click();
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-note");
  await lastAi(page).locator("[data-post-notes-skip]").click();
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-phone");
  await send(page, "90 123 45 67");
  await settled(page);
  const card = lastAi(page).locator("[data-post-card]");
  await expect(card.locator("[data-notes-list] li")).toHaveText(["Erkak, 35 yosh", "Haydovchilik guvohnomasi: C toifa", "Shaxsiy mashinam bor"]);

  // usta: "O'z asboblaringiz bormi?" — yozib javob ("ha") ham tushuniladi; tushunilmasa — tugmalar bilan qayta
  await page.goto("/chat");
  await send(page, "O'zim haqimda e'lon bermoqchiman");
  await settled(page);
  await send(page, "santexnikman");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-tools");
  await expect(lastAi(page)).toContainText("O'z asboblaringiz bormi?");
  await send(page, "bilmadim");
  await expect(lastAi(page)).toContainText("Tushunmadim — quyidagilardan birini tanlang.");
  await expect(lastAi(page).locator("[data-post-wx-tools]")).toHaveCount(2);
  await send(page, "ha");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-region");
});

test("mehmon: gapda kasb aytilgan — so'ralmaydi; ism yoziladi; «Joylash» — bir marta kirib qaytadi va e'lon o'zi joylanadi (boshqa brauzerda ham)", async ({ page, context, browser }) => {
  test.setTimeout(90_000);
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerB]);
  await asGuest(context);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_place" });
  await page.goto("/");

  await send(page, "Men oshpazman, o'zim haqimda e'lon bermoqchiman");
  await settled(page);
  // kasbga xos savollar: "farqi yo'q" va "yo'q" — e'longa yozilmaydi
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-venue");
  await lastAi(page).locator("[data-post-wx-venue='any']").click();
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-region");
  await page.locator("[data-post-region]", { hasText: "Samarqand" }).click();
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-name");
  await expect(lastAi(page)).toContainText("Ismingiz nima?");
  await send(page, "90 123 45 67");
  await expect(lastAi(page)).toContainText("Ismingizni harflar bilan yozing");
  await send(page, "Mening ismim botir");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-gender");
  await lastAi(page).locator("[data-post-gender='male']").click();
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-age");
  await send(page, "31");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-experience");
  // tugma bilan ham bo'ladi
  await lastAi(page).locator("[data-post-exp='3plus']").click();
  await settled(page);
  // izohsiz ham bo'ladi ("yo'q" deb yozsa ham)
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-note");
  await send(page, "yo'q");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-phone");
  await send(page, "+998 90 123 45 67");
  await settled(page);
  const preview = lastAi(page);
  await expect(preview).toHaveAttribute("data-guided-ai", "post-preview");
  await expect(preview.locator("[data-post-card]")).toContainText("Botir");
  await expect(preview.locator("[data-post-card]")).toContainText("Samarqand");
  await expect(preview.locator("[data-post-login-note]")).toHaveText("Joylash uchun bir marta kirasiz — kirgach e'loningiz o'zi joylanadi, savollarga qayta javob bermaysiz.");

  await preview.locator("[data-post-publish]").click();
  await page.waitForURL(/\/auth/);
  const url = new URL(page.url());
  // javoblar serverda ham (0106): qaytish manzilida bir martalik kalit
  const next = url.searchParams.get("next") ?? "";
  expect(next).toMatch(/^\/chat\?post=1&h=[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/);
  expect(url.searchParams.get("phone")).toBe("+998901234567");
  expect(await sql("select 1 from public.guest_post_handoffs")).toHaveLength(1);

  // Telegram'dagi "Ochish" saytni BOSHQA brauzerda ochadi (bu brauzerning xotirasi yo'q) — e'lon baribir qaytadi va o'zi joylanadi
  const other = await browser.newContext({ baseURL: new URL(page.url()).origin, serviceWorkers: "block" });
  await loginAs(other, USERS.workerB);
  const otherPage = await other.newPage();
  await otherPage.goto(next);
  const back = otherPage.locator("[data-guided-ai='post-preview']");
  await expect(back.locator("[data-post-card]")).toContainText("Tajribam — 3 yildan ko'p.");
  await expect(otherPage.locator("[data-guided-ai='post-done']")).toContainText("Tabriklaymiz! E'loningiz joylandi", { timeout: 30_000 });
  await expect(back.locator("[data-post-publish]")).toHaveCount(0);
  await expect(otherPage).toHaveURL(/\/chat$/);
  // bir martalik: serverdagi nusxa o'chdi; havola qayta ochilsa — ikkinchi e'lon joylanmaydi
  expect(await sql("select 1 from public.guest_post_handoffs")).toHaveLength(0);
  const count = async () => (await sql("select 1 from public.worker_profiles where profile_id = $1", [USERS.workerB])).length;
  expect(await count()).toBe(1);
  await otherPage.goto(next);
  await otherPage.waitForTimeout(2500);
  // suhbat shu oynada tiklanadi (bitta "joylandi"), yangi joylash yo'q
  await expect(otherPage.locator("[data-guided-ai='post-done']")).toHaveCount(1);
  expect(await count()).toBe(1);
  await other.close();

  // birinchi brauzerda ham kirsa (shu qurilmadagi zaxira nusxa) — xuddi shunday o'zi joylanadi (o'sha kasb va hudud — yangilanadi)
  await loginAs(context, USERS.workerB);
  await page.goto("/chat?post=1");
  await expect(page.locator("[data-guided-ai='post-done']")).toContainText("Tabriklaymiz! E'loningiz joylandi", { timeout: 30_000 });
  expect(await count()).toBe(1);
});



test("guruh kasbi («men o'qituvchiman») — «aynan qaysi biri?» tugmalari; yangi maqsad yozilsa e'lon to'xtaydi", async ({ page, context }) => {
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  await page.goto("/chat");
  await send(page, "O'zim haqimda e'lon bermoqchiman");
  await settled(page);
  await send(page, "men o'qituvchiman");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-which");
  await expect(lastAi(page)).toContainText("Aynan qanday o'qituvchisiz?");
  await lastAi(page).locator("[data-post-choice]", { hasText: "Matematika o'qituvchisi" }).click();
  await settled(page);
  await expect(page.locator("[data-ai-you]").last()).toHaveText("Siz: Matematika o'qituvchisi");
  // o'qituvchi — qayerda dars bermoqchi (yozib ham: "maktabda")
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-teach_place");
  await expect(lastAi(page)).toContainText("Qayerda dars bermoqchisiz?");
  await send(page, "maktabda");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-cert");

  // e'lon o'rniga qidirmoqchi bo'lsa — oddiy so'rov
  await send(page, "Menga Toshkentdan haydovchi kerak");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", /^(results|none)$/);
});

test("«shifokor», «doktor» — «Aynan qanday shifokorsiz?» (ega, 2026-11-23: avval tushunilmasdi / «Doktorant (PhD)» bo'lib ketardi)", async ({ page, context }) => {
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  for (const word of ["Shifokor", "Doktor"]) {
    await page.goto("/chat?post=new");
    await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-profession");
    await send(page, word);
    await settled(page);
    const which = lastAi(page);
    await expect(which).toHaveAttribute("data-guided-ai", "post-which");
    await expect(which).toContainText("Aynan qanday shifokorsiz?");
    await expect(which).not.toContainText("tushunmadim");
    // hamma yo'nalishlar (terapiya, pediatriya, jarrohlik, …) — guruhlab; doktorantlar yo'q
    await page.locator("#start-chat-text").blur();
    await which.locator("[data-choice-all]").click();
    for (const name of ["Terapevt", "Pediatr", "Kardiolog", "Umumiy jarroh"]) await expect(which.locator("[data-post-choice]", { hasText: new RegExp(`^${name}$`) })).toHaveCount(1);
    await expect(which).not.toContainText(/doktorant/i);
  }
  // tanlangach — keyingi savol
  await lastAi(page).locator("[data-post-choice]", { hasText: /^Kardiolog$/ }).click();
  await settled(page);
  await expect(page.locator("[data-ai-you]").last()).toHaveText("Siz: Kardiolog");
  // shifokor — tibbiy ma'lumoti so'raladi
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-med_edu");
  await expect(lastAi(page)).toContainText("Tibbiy ma'lumotingiz qanday?");
});

test("«menejerman», «meneger» — «Aynan qanday menejersiz?»: ko'p so'raladiganlari birinchi, «Hammasi» — barchasi (ega, 2026-11-24)", async ({ page, context }) => {
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  for (const word of ["menejerman", "Meneger"]) {
    await page.goto("/chat?post=new");
    await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-profession");
    await send(page, word);
    await settled(page);
    const which = lastAi(page);
    await expect(which).toHaveAttribute("data-guided-ai", "post-which");
    await expect(which).toContainText("Aynan qanday menejersiz?");
    await expect(which).not.toContainText("tushunmadim");
    // avval tasodifiy "event menejer" — endi birinchi "Savdo menejeri"
    await expect(which.locator("[data-post-choice]").first()).toHaveText("Savdo menejeri");
    await page.locator("#start-chat-text").blur();
    await which.locator("[data-choice-all]").click();
    for (const name of ["Ofis menejeri", "HR menejer", "SMM menejer", "Banket menejeri"]) await expect(which.locator("[data-post-choice]", { hasText: new RegExp(`^${name}$`) })).toHaveCount(1);
  }
  await lastAi(page).locator("[data-post-choice]", { hasText: /^SMM menejer$/ }).click();
  await settled(page);
  await expect(page.locator("[data-ai-you]").last()).toHaveText("Siz: SMM menejer");
  await expect(lastAi(page)).not.toHaveAttribute("data-guided-ai", "post-which");
});

test("«E'lonlarim» → «+ E'lon joylash» — chatda savollar darhol boshlanadi; vakansiya — alohida ekran", async ({ page, context }) => {
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  await page.goto("/cabinet/elonlar");
  await page.locator("main [data-my-listings-post]").click();
  await page.waitForURL((u) => new URL(u).pathname === "/chat");
  await expect(page.locator("[data-ai-you]").first()).toHaveText("Siz: O'zim haqimda e'lon bermoqchiman");
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-profession");

  await send(page, "Vakansiya joylamoqchiman");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post");
  await expect(page.locator("[data-guided-post-to='employer']")).toHaveAttribute("href", /^\/post\/vacancy\?ai=1/);
});

test("ish izlovchi: e'lonlarni ko'rdi — ostida kichik «+ E'lon joylash» → shu chatda, qidirgan kasbi bilan e'lon boshlanadi", async ({ page, context }) => {
  const [n] = await sql<{ id: string }>("select id from public.profession_nodes where name_uz = 'Oshpaz' and selectable order by depth limit 1");
  await sql(
    `insert into public.vacancies (owner_profile_id, title, region_id, description, status, profession_node_id, salary_from, salary_type, published_at, expires_at)
     select $1, 'PL1 Oshpaz — kafe', r.id, 'Sinov e''loni: kafega oshpaz kerak, 9 dan 18 gacha', 'active', $2, 5000000, 'monthly', now(), now() + interval '10 days'
     from public.regions r where r.slug = 'tashkent_city'`,
    [USERS.employer, n!.id],
  );
  try {
    await loginAs(context, USERS.workerB);
    await asMode(context, "worker");
    await context.clearCookies({ name: "ib_place" });
    await page.goto("/chat");
    await send(page, "Toshkentdan oshpaz ishi kerak");
    await settled(page);
    const res = lastAi(page);
    await expect(res).toHaveAttribute("data-guided-ai", "results");
    // 2026-12-12: e'lonlar ostida alohida karta (oldin kichik "+ E'lon joylash")
    const link = res.locator("[data-guided-post-link='worker']");
    await expect(link).toContainText("O'zim haqimda e'lon berish");
    await page.locator("#start-chat-text").blur();
    await link.click();
    await settled(page);
    // kasb qidiruvdan olindi — so'ralmaydi; savollar shu chatda (birinchisi — oshpazga xos)
    await expect(page).toHaveURL(/\/chat$/);
    await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-venue");
    await expect(page.locator("[data-guided-post-link]")).toHaveCount(0);
  } finally {
    await sql("delete from public.vacancies where title = 'PL1 Oshpaz — kafe'");
  }
});
