import { expect, test, type Page } from "@playwright/test";
import { USERS, asMode, homeSearch, loginAs, next, pickProfession, pickWholeRegion, sql } from "../support";

/**
 * "AI bilan oson joylash" (2026-11-16). 2026-12-19 (ega: «har bir narsani ketma-ket so'rasin, hammasini — bitta oynaga tiqib
 * qo'ysak keksalar chalg'ib ketarkan; pastdan tanlash kataloglarini olib tashla, faqat yozib, golos bilan»):
 *   1) «Qanday ishchi kerak?» — yozadi yoki aytadi (tayyor kasblar ro'yxati yo'q);
 *   2) qolgan hamma savol BITTADAN, tartib bilan: viloyat → tuman → maosh → grafik → ish vaqti → tajriba → jinsi → yosh →
 *      kasbga xos → kim beradi → ism/nomi → izoh → telefon; gapda aytilgani o'z savolida oldindan belgilangan turadi;
 *   3) «Hammasi to'g'rimi?» — asosiysi bitta ixcham kartada, qolgan javoblar yig'ilgan (bosilsa ochiladi); har qator
 *      bosilsa — o'sha savol; pastda sariq «E'lonni joylash».
 * Stendda AI kaliti yo'q — gap lug'at bilan tushuniladi (prod'da AI qo'shimcha to'ldiradi); savollar va joylash bir xil.
 */

test.beforeEach(async () => {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  // e'lon rasmlari (qoralamalar ham) va ularning kunlik hisoblagichi — har yugurish toza
  await sql("delete from public.listing_images where owner_profile_id = $1", [USERS.employer]);
  await sql("delete from public.rate_limits where key like 'listing_images:%' or key like 'listing-image:%'");
});
test.afterAll(async () => {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  await sql("delete from public.listing_images where owner_profile_id = $1", [USERS.employer]);
});

const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
const choice = (page: Page, key: string) => page.locator(`[data-guide-choice="${key}"]`);
const progress = (page: Page) => page.locator("[data-guide-progress]");
/** savol ekranda; `on` — oldindan belgilangan javob (gapda aytilgan yoki oldingi javob) */
async function ask(page: Page, title: string, on?: string) {
  await expect(h1(page)).toHaveText(title);
  if (on) await expect(choice(page, on)).toHaveAttribute("aria-pressed", "true");
}
/** savol → javob tugmasi */
async function answer(page: Page, title: string, key: string, on?: string) {
  await ask(page, title, on);
  await choice(page, key).click();
}
/** telefon — profildagi raqam oldindan qo'yilgan, faqat tasdiqlanadi */
async function confirmPhone(page: Page) {
  await expect(h1(page)).toHaveText("Bog'lanish uchun telefon");
  await page.locator("[data-guide-next]").click();
}
/** qoralama o'qildi va sahifa jonlandi — shundan keyin yoziladi (aks holda yozilgan matn jonlanishda o'chadi) */
async function ready(page: Page) {
  await expect(page.locator("[data-vacancy-guide]")).toBeVisible();
  await expect(page.locator("[data-vacancy-guide][aria-busy]")).toHaveCount(0);
}
/** 1-savol: yozadi (ovoz bilan aytilgani ham shu maydonga tushadi) */
async function say(page: Page, text: string) {
  await page.locator("[data-guide-sentence]").fill(text);
  await page.locator("[data-guide-start]").click();
}

/** ish beruvchi turi va ismi profilda bor (boshqa testlar ham shunday qoldiradi) — natija testlar tartibiga bog'liq bo'lmasin */
async function knownEmployer() {
  await sql(
    `insert into public.employer_profiles (profile_id, employer_type, display_name, onboarding_completed_at) values ($1, 'person', 'Dilnoza', now())
     on conflict (profile_id) do update set employer_type = 'person', display_name = 'Dilnoza'`,
    [USERS.employer],
  );
}

test("chatdan kirish → «Qanday ishchi kerak?» (ro'yxatsiz) → hamma savol bittadan, gapdagisi belgilangan → «Hammasi to'g'rimi?» → joylanadi", async ({ page, context }) => {
  await knownEmployer();
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  // kirgan ish beruvchining asosiy ekrani — chat: "vakansiya joylamoqchiman" → "Vakansiya joylash" → alohida ekran (yordamchi)
  await page.goto("/");
  await homeSearch(page, "Vakansiya joylamoqchiman");
  await page.locator("[data-guided-post-to='employer']").click();
  await page.waitForURL(/\/post\/vacancy\?ai=1/);
  await ask(page, "Qanday ishchi kerak?");
  await ready(page);
  // tayyor kasblar ro'yxati yo'q — faqat yozish maydoni va mikrofon
  await expect(page.locator("[data-guide-choice]")).toHaveCount(0);
  await expect(page.locator("[data-guide-quick]")).toHaveCount(0);
  await expect(page.locator("[data-guide-hint]")).toHaveText("Yozing yoki mikrofonni bosib ayting.");
  await expect(page.locator("[data-guide-sentence]")).toHaveAttribute("placeholder", "Masalan: oshpaz kerak");
  await expect(progress(page)).toHaveText("1-savol");
  await say(page, "Chilonzordagi kafemizga oshpaz kerak, oyligi 5 mln, ovqat bilan");

  // gapda aytilgani ham so'raladi — o'z savolida belgilangan turadi; tepada nechanchi savol ekani. Kasbga xos savol —
  // darhol kasbdan keyin: oshpaz — ish joyi (gapdan «kafe»); sanitar daftarcha so'ralmaydi (ega, 2026-11-27)
  await ask(page, "Qayerda ishlaydi?", "cafe");
  await expect(progress(page)).toHaveText(/^2-savol, jami \d+ ta$/);
  const understood = page.locator("[data-guide-understood]");
  for (const x of ["Oshpaz", "Chilonzor", "5 mln"]) await expect(understood).toContainText(x);
  await choice(page, "cafe").click();
  await ask(page, "Ish qayerda?");
  await expect(progress(page)).toHaveText(/^3-savol, jami \d+ ta$/);
  await expect(page.locator("[data-guide-choice][aria-pressed='true']")).toHaveText("Toshkent shahri");
  await page.locator("[data-guide-choice][aria-pressed='true']").click();
  await ask(page, "Qaysi tuman?");
  await expect(page.locator("[data-guide-choice][aria-pressed='true']")).toHaveText("Chilonzor tumani");
  await page.locator("[data-guide-choice][aria-pressed='true']").click();
  await answer(page, "Oylik qancha?", "5000000", "5000000");
  await answer(page, "Ish grafigi qanday?", "5_2");
  // ish vaqti (ega, 2026-11-24): tayyor oraliqlar yoki o'zi
  await answer(page, "Soat nechadan nechagacha ishlaydi?", "other");
  await page.locator("[data-guide-time='from']").fill("08:30");
  await page.locator("[data-guide-time='to']").fill("17:30");
  await page.locator("[data-guide-next]").click();
  // tajriba — sukut bo'yicha belgilanmagan (aytilmagan), «shart emas» birinchi
  await ask(page, "Tajriba kerakmi?");
  await expect(page.locator("[data-guide-choice][aria-pressed='true']")).toHaveCount(0);
  await choice(page, "0").click();
  // Mehnat kodeksi (ega, 2026-11-27): jinsi va yosh — ixtiyoriy, faqat ish talab qilsa; "Farqi yo'q" birinchi
  await ask(page, "Erkak kerakmi yoki ayol?");
  await expect(page.locator("[data-guide-hint]")).toHaveText("Ixtiyoriy. Faqat ish talab qilsa tanlang.");
  await expect(page.locator("[data-guide-choice]").first()).toHaveAttribute("data-guide-choice", "any");
  await choice(page, "female").click();
  await ask(page, "Yoshi qancha bo'lsin?");
  await expect(page.locator("[data-guide-choices]")).toContainText("18–35 yosh");
  await choice(page, "other").click();
  await page.locator("[data-guide-age='from']").fill("40");
  await page.locator("[data-guide-age='to']").fill("20");
  await expect(page.locator("[data-guide-next]")).toBeDisabled();
  await page.locator("[data-guide-age='from']").fill("20");
  await page.locator("[data-guide-age='to']").fill("40");
  await page.locator("[data-guide-next]").click();
  // kim beradi — profildagi (o'zi), ismi tayyor
  await answer(page, "Kim ish beradi?", "person", "person");
  await ask(page, "Ismingiz?");
  await expect(page.locator("[data-guide-input]")).toHaveValue("Dilnoza");
  await page.locator("[data-guide-next]").click();
  // izoh (ega, 2026-11-22): tayyor variant va/yoki o'zi yozadi; tanlamasdan va yozmasdan "Davom etish" bosilmaydi
  await ask(page, "Qo'shimcha izoh bormi?");
  await expect(page.locator("[data-guide-next]")).toBeDisabled();
  await page.locator("[data-guide-note='dorm']").click();
  await page.locator("[data-guide-notes] [data-guide-input]").fill("obed, yo'lkira tekin. Tel: 90 123 45 67");
  await page.locator("[data-guide-next]").click();
  await expect(page.locator("main")).not.toContainText(/sanitar daftarcha/i);
  await expect(page.locator("[data-guide-hint]")).toHaveText("Profilingizdagi raqam. To'g'rimi?");
  await confirmPhone(page);

  // «Hammasi to'g'rimi?» (ega, 2026-12-19: «juda uzun — yig'ib qo'y»): asosiysi — ixcham kartada; qolgani yig'ilgan,
  // bitta qatorda qisqacha
  await ask(page, "Hammasi to'g'rimi?");
  const done = page.locator("[data-guide-done]");
  const more = page.locator("[data-guide-more]");
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await expect(more).toContainText(/^Qolgan javoblar · \d+ ta/);
  await expect(more).toContainText("5/2 · 08:30–17:30 · Shart emas");
  await expect(page.locator('[data-guide-row="schedule"]')).toHaveCount(0);
  // ixcham: asosiy karta va yig'ilgan qator — 390 px ekranda bir ko'rinishda (tepadan)
  const bottom = await more.evaluate((el) => el.getBoundingClientRect().bottom + window.scrollY);
  expect(bottom).toBeLessThan(844);
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  const row = (k: string) => page.locator(`[data-guide-row="${k}"]`);
  await expect(row("profession")).toContainText("Oshpaz");
  await expect(row("region")).toContainText("Chilonzor");
  await expect(row("salary")).toContainText("5 mln");
  await expect(row("schedule")).toContainText("5/2");
  await expect(row("hours")).toContainText("08:30–17:30");
  await expect(row("experience")).toContainText("Shart emas");
  await expect(row("gender")).toContainText("Ayol");
  await expect(row("age")).toContainText("20–40 yosh");
  await expect(row("x_venue")).toContainText("Kafe");
  await expect(row("employerType")).toContainText("Dilnoza");
  await expect(row("phone")).toContainText("+998");
  // butun qator bosiladi (o'qish uchun nomi: «Maosh: O'zgartirish»)
  await expect(row("salary").getByRole("button")).toHaveAccessibleName("Maosh: O'zgartirish");
  // e'lon matni o'zi tuziladi: gap va tanlovlardan (o'ylab topilgan narsa yo'q); izoh — oxirida ✅ ro'yxat, raqamsiz
  for (const x of ["Chilonzordagi kafemizga oshpaz kerak, oyligi 5 mln, ovqat bilan.", "Ish grafigi: 5/2.", "✅ Ish joyi: kafe", "✅ Yotoqxona bor", "✅ Obed tekin"]) await expect(done).toContainText(x);
  await expect(done).not.toContainText("123 45");
  // o'zgartirish: faqat shu savol, keyin yana shu ekran
  await row("salary").getByRole("button").click();
  await answer(page, "Oylik qancha?", "6000000", "5000000");
  await ask(page, "Hammasi to'g'rimi?");
  await expect(row("salary")).toContainText("6 mln");

  // e'lon rasmi — JOYLASHDAN OLDIN, o'zi yaratiladi (2026-12-16): ko'rish → boshqasi → joylash (stendda soxta OpenAI)
  const image = page.locator("[data-listing-image]");
  await expect(image).toHaveAttribute("data-listing-image", "ready", { timeout: 30_000 });
  const first = await image.locator("[data-listing-image-preview]").getAttribute("src");
  await image.locator("[data-listing-image-again]").click();
  await expect(image).toHaveAttribute("data-listing-image", "ready", { timeout: 30_000 });
  const chosen = await image.locator("[data-listing-image-preview]").getAttribute("src");
  expect(chosen).not.toBe(first);
  // Google Play: AI rasmi haqida ilova ichidan xabar berish (0092) — adminning shikoyatlar navbatiga tushadi
  await sql("delete from public.reports where target_type = 'ai_content' and reporter_profile_id = $1", [USERS.employer]);
  await image.locator("[data-ai-report]").click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toContainText("AI natijasi haqida xabar");
  await sheet.getByText("Haqoratli yoki nomaqbul").click();
  await sheet.locator("#ai-report-details").fill("sinov");
  await sheet.locator("[data-ai-report-send]").click();
  await expect(page.getByText("Shikoyat yuborildi. Moderatorlar ko'rib chiqadi.")).toBeVisible();
  const [rep] = await sql<{ target_id: string; reason: string }>("select target_id, reason::text from public.reports where target_type = 'ai_content' and reporter_profile_id = $1", [USERS.employer]);
  expect(rep!.target_id).toMatch(/^listing_image:[0-9a-f]{32}$/);
  expect(rep!.reason).toBe("abuse");

  // sariq «E'lonni joylash» (e'lon berish — hamma joyda sariq)
  const publish = page.locator("[data-guide-publish]");
  await expect(publish).toHaveText("E'lonni joylash");
  const [bg, yellow] = await publish.evaluate((el) => {
    const probe = document.createElement("span");
    probe.style.color = "var(--highlight)";
    document.body.append(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return [getComputedStyle(el).backgroundColor, c];
  });
  expect(bg).toBe(yellow);
  await publish.click();
  await expect(h1(page)).toHaveText(/E'loningiz joylandi|joylandi/i, { timeout: 20_000 });
  const [img] = await sql<{ image_url: string; status: string }>(
    "select li.image_url, li.status from public.listing_images li join public.vacancies v on v.id = li.entity_id where li.entity = 'vacancy' and v.owner_profile_id = $1",
    [USERS.employer],
  );
  expect(img).toEqual({ image_url: chosen, status: "ready" });
  const [v] = await sql<{ title: string; district: string; salary_from: number; salary_type: string; schedule: string; experience_min_months: number; description: string; gender: string; age_min: number; age_max: number; work_from: string; work_to: string; status: string }>(
    `select v.title, d.name_uz as district, v.salary_from, v.salary_type::text, v.schedule::text, v.experience_min_months, v.description,
            v.gender::text, v.age_min, v.age_max, to_char(v.work_time_from, 'HH24:MI') as work_from, to_char(v.work_time_to, 'HH24:MI') as work_to, v.status::text
     from public.vacancies v left join public.districts d on d.id = v.district_id where v.owner_profile_id = $1`,
    [USERS.employer],
  );
  expect(v).toMatchObject({ title: "Oshpaz", district: "Chilonzor tumani", salary_from: 6_000_000, salary_type: "monthly", schedule: "5_2", experience_min_months: 0 });
  expect(v).toMatchObject({ gender: "female", age_min: 20, age_max: 40, work_from: "08:30", work_to: "17:30", status: "active" });
  expect(v!.description).toMatch(/\n\n✅ Ish joyi: kafe\n✅ Yotoqxona bor\n✅ Obed tekin\n✅ Yo'lkira tekin$/);
  // e'lon sahifasida izoh — yashil belgili ro'yxat
  const [pub] = await sql<{ slug: string }>("select slug from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  await page.goto(`/jobs/${pub!.slug}`);
  await expect(page.locator("[data-notes-list] li")).toHaveText(["Ish joyi: kafe", "Yotoqxona bor", "Obed tekin", "Yo'lkira tekin"]);
});

test("so'z bir nechta kasbga to'g'ri kelsa — eng ko'pi 6 variant va qayta yozish; «Orqaga» — oldingi javob bilan; masofaviy — tuman va ish vaqti yo'q; «Oddiy forma» javoblarni saqlaydi", async ({ page, context }) => {
  await knownEmployer();
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await page.goto("/post/vacancy?ai=1");
  await ready(page);
  // tushunilmagan so'z — shu savolda qoladi
  await say(page, "qwertyuiop");
  await expect(page.getByText("Tushunmadim. Boshqacha yozing yoki ayting — masalan: oshpaz, sotuvchi, haydovchi.")).toBeVisible();
  await ask(page, "Qanday ishchi kerak?");
  // "kuryer" — bir nechta kasb: o'zi tanlab qo'ymaydi, eng mos variantlar (6 tagacha) va qayta yozish maydoni
  await say(page, "kuryer kerak");
  await ask(page, "Qaysi biri?");
  await expect(page.locator("[data-guide-hint]")).toHaveText("Siz yozgan so'zga bir nechta kasb to'g'ri keldi. Bittasini bosing.");
  const opts = page.locator("[data-guide-choices] [data-guide-choice]");
  expect(await opts.count()).toBeGreaterThan(1);
  expect(await opts.count()).toBeLessThanOrEqual(6);
  await expect(page.locator("[data-guide-profession-form]")).toBeVisible();
  await opts.filter({ hasText: /^Ekspress kuryer$/ }).click();

  // kuryer — kasbga xos savol darhol
  await answer(page, "Kuryer nimada yetkazadi?", "moto");
  // viloyat → tuman; adashdi — «Orqaga»: viloyat savoli, tanlagani belgilangan
  await ask(page, "Ish qayerda?");
  await page.locator("[data-guide-choice]").filter({ hasText: /^Samarqand/ }).click();
  await ask(page, "Qaysi tuman?");
  await page.locator("[data-guide-back]").click();
  await ask(page, "Ish qayerda?");
  await expect(page.locator("[data-guide-choice][aria-pressed='true']")).toHaveText(/^Samarqand/);
  // masofaviy ish — tuman ham, ish vaqti ham so'ralmaydi
  await choice(page, "remote").click();
  await ask(page, "Oylik qancha?");
  await page.locator("[data-guide-pay-switch]").click();
  await answer(page, "Kunlik haq qancha?", "200000");
  await answer(page, "Ish grafigi qanday?", "shift");
  await answer(page, "Tajriba kerakmi?", "0");
  await answer(page, "Erkak kerakmi yoki ayol?", "any");
  await answer(page, "Yoshi qancha bo'lsin?", "any");
  // kim beradi — boshqasini tanlasa, nomi yangidan so'raladi
  await answer(page, "Kim ish beradi?", "company", "person");
  await ask(page, "Tashkilot nomi?");
  await expect(page.locator("[data-guide-input]")).toHaveValue("");
  await page.locator("[data-guide-input]").fill("Tez Yetkaz");
  await page.locator("[data-guide-next]").click();
  await ask(page, "Qo'shimcha izoh bormi?");
  await page.locator("[data-guide-notes-skip]").click();
  await confirmPhone(page);
  await ask(page, "Hammasi to'g'rimi?");
  const row = (k: string) => page.locator(`[data-guide-row="${k}"]`);
  await page.locator("[data-guide-more]").click();
  await expect(row("district")).toHaveCount(0);
  await expect(row("hours")).toHaveCount(0);
  await expect(row("region")).toContainText("Masofadan");
  await expect(row("salary")).toContainText("Kunlik");
  await expect(row("x_transport")).toContainText("Mototsikl");
  await expect(row("employerType")).toContainText("Tez Yetkaz");
  // e'lon matni — kasbga xos javob ✅ bilan
  await expect(page.locator("[data-guide-done]")).toContainText("✅ Mototsiklda yetkazadi");

  // oddiy formaga o'tsa — javoblar yo'qolmaydi
  await page.locator("[data-guide-classic]").click();
  await expect(page).not.toHaveURL(/ai=1/);
  await expect(page.getByText("4/4")).toBeVisible();
  await expect(page.getByRole("main")).toContainText("kuryer", { ignoreCase: true });
  await expect(page.getByRole("main")).toContainText("Tez Yetkaz");
});

test("«shifokor kerak», «doktor kerak» — turli shifokorlar variant (doktorant emas; ega, 2026-11-23)", async ({ page, context }) => {
  await knownEmployer();
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  for (const text of ["shifokor kerak", "doktor kerak"]) {
    await page.goto("/post/vacancy?ai=1");
    await ready(page);
    await say(page, text);
    await ask(page, "Qaysi biri?");
    const opts = page.locator("[data-guide-choices] [data-guide-choice]");
    // har yo'nalishdan (eng ko'pi 6 ta): terapevt, kardiolog, pediatr …; ro'yxatda yo'g'i — pastda qayta yozadi
    expect(await opts.count()).toBeLessThanOrEqual(6);
    for (const name of ["Terapevt", "Kardiolog", "Pediatr"]) await expect(opts.filter({ hasText: new RegExp(`^${name}$`) })).toHaveCount(1);
    await expect(page.locator("[data-guide-choices]")).not.toContainText(/doktorant/i);
    await expect(page.locator("[data-guide-profession-form]")).toBeVisible();
  }
});

test("gapdagi ish vaqti («soat 9 dan 18 gacha») kasb emas: «Oshpaz», «Soatsoz» emas (2026-11-27)", async ({ page, context }) => {
  await knownEmployer();
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await page.goto("/post/vacancy?ai=1");
  await ready(page);
  await say(page, "Chilonzordagi kafemizga oshpaz kerak, oyligi 5 mln, soat 9 dan 18 gacha");
  const understood = page.locator("[data-guide-understood]");
  await expect(understood).toContainText("Oshpaz");
  await expect(understood).not.toContainText("Soatsoz");
});

test("«menejer kerak», «meneger kerak» — «Qanday menejer kerak?»: eng ko'p so'raladigan 6 tasi va qayta yozish; aniq aytilgani — darhol (ega, 2026-11-24)", async ({ page, context }) => {
  await knownEmployer();
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  const opts = page.locator("[data-guide-choices] [data-guide-choice]");
  // avval "meneger" tushunilmasdi, "menejer" esa tasodifiy "Tadbir tashkilotchisi (event menejer)" bo'lib qolardi
  for (const text of ["menejer kerak", "meneger kerak", "Нужен менеджер"]) {
    await page.goto("/post/vacancy?ai=1");
    await ready(page);
    await say(page, text);
    await ask(page, "Qanday menejer kerak?");
    // katalog yo'q (2026-12-19): 6 tasi, «Hammasi» va «Boshqa kasb» tugmalari o'rniga — pastda yozish maydoni
    await expect(opts).toHaveCount(6);
    await expect(opts.first()).toHaveText("Savdo menejeri");
    await expect(page.locator("[data-guide-choices]")).not.toContainText(/event/i);
    await expect(choice(page, "all")).toHaveCount(0);
    await expect(choice(page, "other")).toHaveCount(0);
  }
  // ro'yxatda yo'g'ini yozadi
  await page.locator("[data-guide-sentence]").fill("ofis menejeri");
  await page.locator("[data-guide-start]").click();
  await expect(page.locator("[data-guide-understood]")).toContainText("Ofis menejeri");
  await expect(h1(page)).not.toHaveText("Qanday menejer kerak?");

  // qaysi menejerligi aytilgan — so'ralmaydi (imlo xatosi bilan ham)
  for (const [text, name] of [
    ["savdo menejeri kerak", "Savdo menejeri"],
    ["restoranga meneger kerak", "Restoran menejeri"],
  ] as const) {
    await page.goto("/post/vacancy?ai=1");
    await ready(page);
    await say(page, text);
    await expect(page.locator("[data-guide-understood]")).toContainText(name);
    await expect(h1(page)).not.toHaveText(/Qanday menejer kerak\?|Qaysi biri\?/);
  }
});

test("oddiy formadan kirish; kasb xato yozilsa ham topiladi; usta «bir martalik» — ish grafigi va ish vaqti so'ralmaydi", async ({ page, context }) => {
  await knownEmployer();
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await page.goto("/post/vacancy?step=1");
  const entry = page.locator("[data-guide-open]");
  await expect(entry).toContainText("AI bilan oson joylash");
  await entry.click();
  await ask(page, "Qanday ishchi kerak?");
  await ready(page);
  await say(page, "Yunusobodda santexnk kerak");
  await expect(page.locator("[data-guide-understood]")).toContainText("Santexnik");
  // usta — kasbga xos savol darhol: doimiy yoki bir martalik
  await answer(page, "Ish doimiymi yoki bir martalik?", "once");
  await ask(page, "Ish qayerda?");
  await expect(page.locator("[data-guide-choice][aria-pressed='true']")).toHaveText("Toshkent shahri");
  await page.locator("[data-guide-choice][aria-pressed='true']").click();
  await ask(page, "Qaysi tuman?");
  await expect(page.locator("[data-guide-choice][aria-pressed='true']")).toHaveText("Yunusobod tumani");
  await page.locator("[data-guide-choice][aria-pressed='true']").click();
  await answer(page, "Oylik qancha?", "negotiable");
  // bir martalik — grafik ham, ish vaqti ham yo'q: darhol tajriba
  await ask(page, "Tajriba kerakmi?");
  // «Orqaga» — oldingi savol (maosh), javobi belgilangan
  await page.locator("[data-guide-back]").click();
  await ask(page, "Oylik qancha?", "negotiable");
});

test("kasbga qarab savol (ega, 2026-11-24): gapdan guvohnoma, ish vaqti, jinsi va yosh tushuniladi — savolda belgilangan turadi; bazada saqlanadi", async ({ page, context }) => {
  await knownEmployer();
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await page.goto("/post/vacancy?ai=1");
  await ready(page);
  await say(page, "Yunusobodga C toifa haydovchi kerak, yigitlar, 25-45 yosh, soat 8 dan 17 gacha");
  const understood = page.locator("[data-guide-understood]");
  for (const x of ["Haydovchi", "Yunusobod", "C toifa", "08:00–17:00", "Erkak", "25–45 yosh"]) await expect(understood).toContainText(x);
  // haydovchi: guvohnoma (gapdan — C) va mashina kimniki — darhol
  await answer(page, "Qaysi toifadagi haydovchilik guvohnomasi kerak?", "C", "C");
  await answer(page, "Mashina kimniki bo'ladi?", "own");
  await ask(page, "Ish qayerda?");
  await expect(page.locator("[data-guide-choice][aria-pressed='true']")).toHaveText("Toshkent shahri");
  await page.locator("[data-guide-choice][aria-pressed='true']").click();
  await ask(page, "Qaysi tuman?");
  await expect(page.locator("[data-guide-choice][aria-pressed='true']")).toHaveText("Yunusobod tumani");
  await page.locator("[data-guide-choice][aria-pressed='true']").click();
  await answer(page, "Oylik qancha?", "6000000");
  await answer(page, "Ish grafigi qanday?", "6_1");
  // gapdagi ish vaqti, jinsi, yosh — belgilangan
  await ask(page, "Soat nechadan nechagacha ishlaydi?");
  await expect(page.locator("[data-guide-choice][aria-pressed='true']")).toHaveText("08:00–17:00");
  await page.locator("[data-guide-choice][aria-pressed='true']").click();
  await answer(page, "Tajriba kerakmi?", "36");
  await answer(page, "Erkak kerakmi yoki ayol?", "male", "male");
  await ask(page, "Yoshi qancha bo'lsin?");
  await expect(page.locator("[data-guide-choice][aria-pressed='true']")).toHaveText("25–45 yosh");
  await page.locator("[data-guide-choice][aria-pressed='true']").click();
  await answer(page, "Kim ish beradi?", "person", "person");
  await page.locator("[data-guide-next]").click();
  await page.locator("[data-guide-notes-skip]").click();
  await confirmPhone(page);
  await ask(page, "Hammasi to'g'rimi?");
  const done = page.locator("[data-guide-done]");
  await page.locator("[data-guide-more]").click();
  for (const x of ["C toifa", "O'z mashinasi bilan", "08:00–17:00", "Erkak", "25–45 yosh", "✅ Haydovchilik guvohnomasi: C toifa", "✅ O'z mashinasi bilan ishlaydi"]) await expect(done).toContainText(x);
  await page.locator("[data-guide-publish]").click();
  await expect(h1(page)).toHaveText(/joylandi/i, { timeout: 20_000 });
  const [v] = await sql<{ gender: string; age_min: number; age_max: number; work_from: string; work_to: string; description: string }>(
    `select gender::text, age_min, age_max, to_char(work_time_from, 'HH24:MI') as work_from, to_char(work_time_to, 'HH24:MI') as work_to, description
       from public.vacancies where owner_profile_id = $1`,
    [USERS.employer],
  );
  expect(v).toMatchObject({ gender: "male", age_min: 25, age_max: 45, work_from: "08:00", work_to: "17:00" });
  expect(v!.description).toMatch(/✅ Haydovchilik guvohnomasi: C toifa\n✅ O'z mashinasi bilan ishlaydi$/);
});

test("IT: «masofadan» deyilgan — «Qayerda ishlaydi?» belgilangan, keyin joy masofaviy; tuman va ish vaqti so'ralmaydi", async ({ page, context }) => {
  await knownEmployer();
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await page.goto("/post/vacancy?ai=1");
  await ready(page);
  await say(page, "Frontend dasturchi kerak, masofadan");
  await expect(page.locator("[data-guide-understood]")).toContainText("Masofadan");
  // IT: daraja (kasbga xos) — darhol; format gapdan (masofadan) — so'ralmaydi
  await ask(page, "Qaysi darajadagi mutaxassis kerak?");
  await page.locator("[data-guide-choice]").first().click();
  await ask(page, "Ish qayerda?", "remote");
  await choice(page, "remote").click();
  await answer(page, "Oylik qancha?", "negotiable");
  await ask(page, "Ish grafigi qanday?");
  await expect(page.locator("main")).not.toContainText("Qaysi tuman?");
});

test("audit (ega, 2026-11-24): asosiy «E'lon berish» — savollar bilan; oddiy formada ham kasbga xos savol, jinsi, yosh, ish vaqti", async ({ page, context }) => {
  await knownEmployer();
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  // /post/vacancy (asosiy tugma) — savollar bilan ochiladi
  await page.goto("/post/vacancy");
  await expect(h1(page)).toHaveText("Qanday ishchi kerak?");
  await ready(page);
  // "Oddiy forma" — 4 qadam; 3-qadamda "Talablar"
  await page.locator("[data-guide-classic]").click();
  await expect(page).toHaveURL(/step=1/);
  await pickProfession(page, "Buxgalter", "Buxgalter");
  await next(page);
  await pickWholeRegion(page);
  await next(page);
  const req = page.locator("[data-vacancy-requirements]");
  await expect(req.locator("[data-vacancy-extra='fin_soft']")).toContainText("Qaysi dasturni bilishi kerak?");
  await req.locator("[data-vacancy-extra='fin_soft']").getByRole("radio", { name: "1C" }).click();
  // jinsi va yosh — ixtiyoriy, izoh bilan; "Farqi yo'q" birinchi
  await expect(req.locator("[data-vacancy-gender]")).toContainText("Ixtiyoriy. Faqat ish talab qilsa tanlang.");
  await expect(req.locator("[data-vacancy-gender]").getByRole("radio").first()).toHaveAccessibleName("Farqi yo'q");
  await expect(req.locator("[data-vacancy-age]").getByRole("radio").first()).toHaveAccessibleName("Farqi yo'q");
  await req.locator("[data-vacancy-gender]").getByRole("radio", { name: "Ayol" }).click();
  await req.locator("[data-vacancy-age]").getByRole("radio", { name: "25–45 yosh" }).click();
  await req.locator("[data-vacancy-hours]").getByRole("radio", { name: "09:00–18:00" }).click();
  await page.getByRole("radio", { name: "O'zim uchun" }).click();
  await page.locator("#org").fill("Dilnoza");
  await page.locator("#phone").fill("90 111 22 33");
  await page.locator("#desc").fill("Buxgalter kerak, hisobotlar va soliq.");
  await page.locator("#salary-from").fill("6000000");
  await next(page);
  await expect(page.getByRole("main")).toContainText("Ish vaqti: 09:00–18:00");
  await expect(page.getByRole("main")).toContainText("Jinsi: Ayol");
  await expect(page.getByRole("main")).toContainText("25–45 yosh");
  await page.getByRole("button", { name: "E'lonni joylash" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/joylandi/i, { timeout: 20_000 });
  const [v] = await sql<{ gender: string; age_min: number; age_max: number; work_from: string; description: string }>(
    "select gender::text, age_min, age_max, to_char(work_time_from, 'HH24:MI') as work_from, description from public.vacancies where owner_profile_id = $1",
    [USERS.employer],
  );
  expect(v).toMatchObject({ gender: "female", age_min: 25, age_max: 45, work_from: "09:00" });
  expect(v!.description).toMatch(/\n\n✅ 1C dasturini bilishi shart$/);
});
