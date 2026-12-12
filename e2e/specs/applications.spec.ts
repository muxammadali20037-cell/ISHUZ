import { expect, test, type Locator, type Page } from "@playwright/test";
import { USERS, loginAs, sql } from "../support";

/**
 * C8.8 · arizalar, takliflar, chat, bildirishnomalar — ikki rol bilan oxirigacha:
 * ishchi ariza yuboradi → ish beruvchi kabinetdan ko'radi, holatni o'zgartiradi, yozadi → ishchi bildirishnoma oladi va javob beradi;
 * ish beruvchi to'g'ridan-to'g'ri taklif yuboradi → ishchi qabul qiladi → ish beruvchiga xabar.
 */

async function setup() {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  await sql("delete from public.job_offers where employer_profile_id = $1", [USERS.employer]);
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerB]);
  await sql("delete from public.notifications where profile_id = any($1)", [[USERS.employer, USERS.workerB]]);
  // oddiy "Ish e'loni berish" oqimi qoldiradigan holat: ish beruvchi profili ("O'zim uchun") va faol rol
  await sql(
    `insert into public.employer_profiles (profile_id, employer_type, display_name, onboarding_completed_at)
     values ($1, 'person', 'Dilnoza opa', now()) on conflict (profile_id) do nothing`,
    [USERS.employer],
  );
  await sql("update public.profiles set active_role = coalesce(active_role, 'employer') where id = $1", [USERS.employer]);
  const [n] = await sql<{ id: string }>("select id from public.profession_nodes where name_uz = 'Buxgalter' and selectable limit 1");
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  const [v] = await sql<{ id: string; slug: string }>(
    `insert into public.vacancies (owner_profile_id, title, region_id, description, status, profession_node_id, salary_negotiable, published_at, expires_at)
     values ($1, 'Buxgalter', $2, 'Kichik do''konga buxgalter kerak, haftasiga 5 kun', 'active', $3, true, now(), now() + interval '10 days')
     returning id, slug`,
    [USERS.employer, r!.id, n!.id],
  );
  // oddiy oqimdagi kabi familiyasiz ishchi ("Botir"): faqat ism so'raladi
  await sql("update public.profiles set last_name = '' where id = $1", [USERS.workerB]);
  const [w] = await sql<{ id: string }>(
    `insert into public.worker_profiles (profile_id, headline, about, region_id, profession_node_id, experience_level, onboarding_completed_at)
     values ($1, 'Buxgalter', 'Buxgalteriya, 1C, soliq hisobotlari', $2, $3, '3_5y', now()) returning id`,
    [USERS.workerB, r!.id, n!.id],
  );
  return { vacancy: v!, workerId: w!.id };
}

// token rangi brauzer hisoblagan ko'rinishda (5.0 tokenlari oklch da — matn sifatida emas, namuna element orqali solishtiriladi)
function tokenColor(page: Page, token: string) {
  return page.evaluate((v) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${v})`;
    document.body.append(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  }, token);
}

// tugma foni = asosiy rang (--primary)
async function isPrimary(page: Page, el: Locator) {
  const [bg, primary] = await Promise.all([el.evaluate((e) => getComputedStyle(e).backgroundColor), tokenColor(page, "--primary")]);
  return bg === primary;
}

test.afterEach(async () => {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  await sql("delete from public.job_offers where employer_profile_id = $1", [USERS.employer]);
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerB]);
  await sql("update public.profiles set last_name = 'Boboyev' where id = $1", [USERS.workerB]);
});

test("ariza: ishchi yuboradi → ish beruvchi kabinetdan ochadi, holatni o'zgartiradi, yozadi → ishchi bildirishnoma oladi va javob beradi", async ({ page, context }) => {
  test.setTimeout(120_000);
  const { vacancy } = await setup();

  // ishchi: ariza
  await loginAs(context, USERS.workerB);
  await page.goto(`/jobs/${vacancy.slug}`);
  await page.getByRole("button", { name: "Ariza yuborish" }).last().click();
  // 3 qadam: rezyume → qo'shimcha → tasdiqlash
  for (let i = 0; i < 2; i++) await page.getByRole("dialog").getByRole("button", { name: "Davom etish" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Ariza yuborish" }).click();
  await expect(page.getByRole("dialog").getByText("Ariza yuborildi").first()).toBeVisible();
  await page.getByRole("link", { name: "Arizani ko'rish" }).click();
  await expect(page).toHaveURL(/\/applications\/[0-9a-f-]{36}$/);

  // ish beruvchi: kabinetdagi vakansiya kartasida arizalar soni va havola (asosiy keyingi amal)
  await context.clearCookies();
  await loginAs(context, USERS.employer);
  // e'lonlar — "E'lonlarim" bo'limida (2026-11-21: pastki menyuning 2-bo'limi)
  await page.goto("/cabinet/elonlar");
  const apps = page.getByRole("link", { name: /Arizalar: 1 ta/ });
  await expect(apps).toBeVisible();
  await expect(apps).toContainText("1 ta yangi");
  await apps.click();
  await expect(page).toHaveURL(new RegExp(`/employer/vacancies/${vacancy.id}/applications$`));
  await page.getByRole("link", { name: /Botir/ }).first().click();
  await expect(page).toHaveURL(new RegExp(`/employer/vacancies/${vacancy.id}/applications/[0-9a-f-]{36}$`));

  // moslik bloki yo'q (ega, 2026-11-22: "moslik umuman kerak emas") — foiz, daraja, sabablar ko'rsatilmaydi
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "Moslik" })).toHaveCount(0);
  await expect(main.getByText(/Kasbi aynan mos|Juda mos|\d+% mos/)).toHaveCount(0);
  const write = main.getByRole("link", { name: "Yozish" });
  await expect(write).toBeVisible();

  await main.getByRole("button", { name: "Tanlovga olish" }).click();
  await expect.poll(async () => (await sql<{ status: string }>("select status from public.applications where vacancy_id = $1", [vacancy.id]))[0]?.status).toBe("shortlisted");

  await write.click();
  await expect(page).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
  const conversationUrl = page.url();
  const box = page.getByPlaceholder("Xabar yozing...");
  await box.fill("Assalomu alaykum! Ertaga 10:00 da suhbatga kela olasizmi?");
  await box.press("Enter");
  await expect(box).toHaveValue("");
  await expect(page.locator("span", { hasText: "Ertaga 10:00 da suhbatga kela olasizmi?" })).toBeVisible();

  // ish beruvchi bildirishnomasi: "Botir ." emas, foiz emas
  await page.goto("/notifications");
  await expect(page.getByText("Botir ariza yubordi", { exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByText(/Juda mos/)).toHaveCount(0);
  await expect(page.getByRole("main").getByText(/Botir \.|\d+% mos/)).toHaveCount(0);

  // ishchi: bildirishnomalar (holat — ogohlantirish rangida emas), chat javobi
  await context.clearCookies();
  await loginAs(context, USERS.workerB);
  await page.goto("/notifications");
  await expect(page.getByText("Ariza holati: Tanlovda")).toBeVisible();
  await expect(page.getByRole("main").locator(".bg-warning-soft")).toHaveCount(0);
  await page.getByText("Ertaga 10:00 da suhbatga kela olasizmi?").first().click();
  await expect(page).toHaveURL(conversationUrl);
  const reply = page.getByPlaceholder("Xabar yozing...");
  await reply.fill("Ha, kela olaman. Rahmat!");
  await reply.press("Enter");
  await expect(reply).toHaveValue("");
  await expect(page.locator("span", { hasText: "Ha, kela olaman. Rahmat!" })).toBeVisible();

  // ish beruvchi javobni ko'radi
  await context.clearCookies();
  await loginAs(context, USERS.employer);
  await page.goto(conversationUrl);
  await expect(page.locator("span", { hasText: "Ha, kela olaman. Rahmat!" })).toBeVisible();
});

test("taklif: ish beruvchi yuboradi → ishchi qabul qiladi (asosiy rang tugma) → ish beruvchiga bildirishnoma", async ({ page, context }) => {
  test.setTimeout(120_000);
  const { workerId } = await setup();
  await loginAs(context, USERS.employer);
  await page.goto(`/workers/${workerId}`);
  await page.getByRole("button", { name: "Taklif yuborish" }).first().click();
  // ega (2026-11-19): o'z vakansiyalari ro'yxatidan tanlanmaydi — "Qanday vakansiya taklif qilmoqchisiz?" deb o'zi yozadi
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("radio")).toHaveCount(0);
  await sheet.getByRole("button", { name: "Taklif yuborish" }).click();
  await expect(sheet.getByText("Lavozim nomini kiriting (kamida 2 ta belgi)")).toBeVisible();
  await sheet.getByLabel("Qanday vakansiya taklif qilmoqchisiz?").fill("Buxgalter");
  await sheet.getByRole("button", { name: "Taklif yuborish" }).click();
  await expect(page.getByText("Taklif yuborildi")).toBeVisible();
  const [offer] = await sql<{ title: string; vacancy_id: string | null }>("select title, vacancy_id from public.job_offers where employer_profile_id = $1", [USERS.employer]);
  expect(offer).toEqual({ title: "Buxgalter", vacancy_id: null });

  await context.clearCookies();
  await loginAs(context, USERS.workerB);
  await page.goto("/offers");
  await page.locator("main a[href^='/offers/']").first().click();
  const accept = page.getByRole("main").getByRole("button", { name: "Qabul qilish" });
  // qabul qilish — asosiy amal: tasdiqlash oynasidagi bilan bir xil asosiy rang (avval sahifada yashil, oynada ko'k edi)
  expect(await isPrimary(page, accept)).toBe(true);
  await accept.click();
  await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "Qabul qilish" }).click();
  await expect(page.getByText("Siz taklifni qabul qildingiz")).toBeVisible();
  const call = page.getByRole("link", { name: "Qo'ng'iroq qilish" });
  await expect(call).toBeVisible();
  expect(await isPrimary(page, call)).toBe(true);

  await context.clearCookies();
  await loginAs(context, USERS.employer);
  await page.goto("/notifications");
  await expect(page.getByText("Taklif qabul qilindi")).toBeVisible();
  await expect(page.getByText("Botir · Buxgalter")).toBeVisible(); // familiyasiz — "Botir ·", ortiqcha bo'shliq/nuqta yo'q
});

test("chat bo'sh holati rolga mos: ish beruvchiga 'arizani oching', ishchiga 'ishlarni ko'rish'", async ({ page, context }) => {
  await setup();
  await loginAs(context, USERS.employer);
  await page.goto("/messages");
  await expect(page.getByText("Hozircha suhbatlar yo'q")).toBeVisible();
  await expect(page.getByText(/arizasini oching/)).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Kelgan arizalar" })).toHaveAttribute("href", "/employer/applications");

  await context.clearCookies();
  await loginAs(context, USERS.workerB);
  await page.goto("/messages");
  await expect(page.getByRole("main").getByRole("link", { name: "Ishlarni ko'rish" })).toBeVisible();
});

test("desktop: ariza sahifasida amallar o'ng ustunda, sahifa boshida", async ({ page, context }) => {
  const { vacancy, workerId } = await setup();
  const [app] = await sql<{ id: string }>("insert into public.applications (vacancy_id, worker_id, cover_message) values ($1, $2, 'Assalomu alaykum!') returning id", [vacancy.id, workerId]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await loginAs(context, USERS.employer);
  await page.goto(`/employer/vacancies/${vacancy.id}/applications/${app!.id}`);
  const main = page.getByRole("main");
  // boundingBox() kutmaydi — avval ko'rinishini kutamiz
  await expect(main.getByRole("link", { name: "Yozish" })).toBeVisible();
  await expect(main.getByRole("heading", { name: "Holat tarixi" })).toBeVisible();
  const write = (await main.getByRole("link", { name: "Yozish" }).boundingBox())!;
  const timeline = (await main.getByRole("heading", { name: "Holat tarixi" }).boundingBox())!;
  // o'ng ustun (chap ustundagi tafsilotlardan o'ngda) va sahifa boshida — mobil tartib desktop'ga ta'sir qilmagan
  expect(write.x).toBeGreaterThan(timeline.x + 250);
  expect(write.y).toBeLessThan(450);
});

// Ega (2026-12-12): "ustiga bossa ochilib bog'lanish ko'rinadi — ko'pchilik ochish kerakligini tushunmayapti, tugma qo'sh".
test("nomzodlar ro'yxati (mobil): kartada «Bog'lanish» va «Batafsil» tugmalari → kontakt bo'limiga olib boradi", async ({ page, context }) => {
  const { vacancy, workerId } = await setup();
  const [app] = await sql<{ id: string }>("insert into public.applications (vacancy_id, worker_id, cover_message, status) values ($1, $2, 'Assalomu alaykum!', 'interview') returning id", [vacancy.id, workerId]);
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAs(context, USERS.employer);
  await page.goto(`/employer/vacancies/${vacancy.id}/applications`);
  const card = page.locator("article").filter({ has: page.locator("[data-applicant-actions]") }).first();
  const contact = card.getByRole("link", { name: "Bog'lanish" });
  await expect(contact).toBeVisible();
  await expect(contact).toHaveAttribute("href", `/employer/vacancies/${vacancy.id}/applications/${app!.id}#contact`);
  await expect(card.getByRole("link", { name: "Batafsil" })).toHaveAttribute("href", `/employer/vacancies/${vacancy.id}/applications/${app!.id}`);
  // tugma — asosiy rang (ko'zga tashlanadi)
  expect(await isPrimary(page, contact)).toBe(true);
  // tugmalar kartaning to'liq havolasi ustida — bosilganda aynan o'zi ishlaydi
  await contact.click();
  await expect(page).toHaveURL(new RegExp(`/applications/${app!.id}#contact$`));
  await expect(page.locator("#contact").getByText("Nomzod kontakti")).toBeInViewport();
});

// Audit (2026-11): qidiruv kartasida o'z arizasi holati hamma vaqt yashil "✓" bilan chiqardi — "Rad etildi" ham.
// Endi rang arizalar sahifasidagi bilan bir xil: rad etilgan — qizil, yashil faqat taklif va ishga olinganda.
test("qidiruv kartasi: rad etilgan ariza yashil emas, qizil ko'rinadi", async ({ page, context }) => {
  const { vacancy, workerId } = await setup();
  await sql("insert into public.applications (vacancy_id, worker_id, status) values ($1, $2, 'rejected')", [(await sql<{ id: string }>("select id from public.vacancies where slug = $1", [vacancy.slug]))[0]!.id, workerId]);
  const [n] = await sql<{ id: string }>("select id from public.profession_nodes where name_uz = 'Buxgalter' and selectable limit 1");
  await loginAs(context, USERS.workerB);
  await page.goto(`/search?mode=jobs&p=${n!.id}&region=all`);
  const badge = page.locator('a[href="/applications"][data-status="rejected"]').first();
  await expect(badge).toBeVisible();
  await expect(badge).toContainText("Rad etildi");
  const [color, success, danger] = await Promise.all([badge.evaluate((e) => getComputedStyle(e).color), tokenColor(page, "--success"), tokenColor(page, "--destructive")]);
  expect(color).not.toBe(success);
  expect(color).toBe(danger);
});
