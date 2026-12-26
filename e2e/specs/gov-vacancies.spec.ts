import { expect, test, type Page } from "@playwright/test";
import { USERS, asGuest, asMode, chatSend, sql } from "../support";

/**
 * Ega (2026-12-25): «ko'pchilik ish beruvchilar yo'qligi uchun chiqib ketyapti — qayerdan bo'lsa ham ish beruvchilarni topishimiz
 * kerak». Davlat bazasidagi (ish.mehnat.uz) vakansiyalar import RPC orqali keladi (0116) va qidiruvda, chatda, alohida
 * sahifalarda manba havolasi bilan ko'rinadi. Test ma'lumoti — import RPC'ning o'zi bilan (token xeshi bazada).
 */
test.use({ serviceWorkers: "block" });

const TOKEN = "e2e-gov-token-0123456789abcdefghijklmnop";
const lastAi = (page: Page) => page.locator("[data-guided-ai]").last();
const settled = (page: Page) => expect(page.locator("[data-guided-ai='thinking'], [data-guided-ai='searching']")).toHaveCount(0, { timeout: 20_000 });

let driverId = 0;
let driverExternal = 0;

test.beforeAll(async () => {
  await sql("delete from public.gov_vacancies");
  await sql("insert into public.gov_import_tokens (token_hash, expires_at, note) values (encode(extensions.digest($1::text, 'sha256'), 'hex'), now() + interval '1 hour', 'e2e') on conflict do nothing", [TOKEN]);
  const [tash] = await sql<{ soato: string }>("select d.soato from public.districts d join public.regions r on r.id = d.region_id where r.soato = '1726' and d.soato is not null order by d.soato limit 1");
  const [andijan] = await sql<{ soato: string }>("select soato from public.districts where soato like '1703%' order by soato limit 1");
  const today = new Date().toISOString().slice(0, 10);
  const items = [
    // bir tashkilot, bir lavozim, bir tuman — bitta karta, «3 ta o'rin»
    ...[9100001, 9100002, 9100003].map((id) => ({ id, t: "Ҳайдовчи", tr: "Водитель", c: '"TOSHKENT AVTOBUS PARKI" MCHJ', tin: "300000001", s7: tash!.soato, sal: "4200000.00", rate: "1.00", d: today })),
    { id: 9100010, t: "Тикувчи", c: "ANDIJON TIKUV FABRIKASI MAS'ULIYATI CHEKLANGAN JAMIYAT XORIJIY KORXONASI FILIALI", tin: "300000002", s7: andijan!.soato, sal: "2500000", rate: "1.00", d: today },
    { id: 9100020, t: "Бошланғич синф ўқитувчиси", c: "3-son maktab", tin: "300000003", s7: andijan!.soato, sal: "3105636", rate: "1.00", d: today },
    // yakka tartibdagi tadbirkor: olib keluvchi ismi va JShShIR'ni yubormaydi; kelib qolsa ham saqlanmaydi
    { id: 9100030, t: "Ошпаз", c: "TESTOV TEST TESTOVICH", tin: "31234567890123", s7: andijan!.soato, sal: "2000000", rate: "1.00", d: today },
  ];
  await sql("select public.gov_import_batch($1, $2, $3::jsonb)", [TOKEN, "e2erun00000001", JSON.stringify(items)]);
  await sql("select public.gov_import_finish($1, $2, true)", [TOKEN, "e2erun00000001"]);
  await sql("select public.gov_import_details($1, $2::jsonb)", [
    TOKEN,
    JSON.stringify([
      { id: 9100003, duties: "Йўловчиларни белгиланган йўналишда ташиш", requirements: "D тоифали ҳайдовчилик гувоҳномаси", conditions: "Иш кунлари: душанба–шанба", education: "ССПО", experience: "3", languages: "uz, ru", hide_salary: "false", phones: ["+998 (71) 200-00-01"] },
      { id: 9100010, phones: [] },
    ]),
  ]);
  const [row] = await sql<{ id: number; external_id: number }>("select id, external_id from public.gov_vacancies where title_lat = 'Haydovchi'");
  driverId = Number(row!.id);
  driverExternal = Number(row!.external_id);
});

test.afterAll(async () => {
  await sql("delete from public.gov_vacancies");
  await sql("delete from public.gov_import_tokens where note = 'e2e'");
});

test("import: bir xillari birlashadi, lotinga o'giriladi, kasb va hudud moslanadi", async () => {
  const rows = await sql<{ title_lat: string; company_lat: string; slots: number; node: boolean; region: boolean; district: boolean }>(
    "select title_lat, company_lat, slots, node_id is not null as node, region_id is not null as region, district_id is not null as district from public.gov_vacancies where active order by title_lat",
  );
  expect(rows.map((r) => r.title_lat)).toEqual(["Boshlang'ich sinf o'qituvchisi", "Haydovchi", "Oshpaz", "Tikuvchi"]);
  const [cook] = await sql<{ company_name: string; company_tin: string | null; company_person: boolean }>("select company_name, company_tin, company_person from public.gov_vacancies where title_lat = 'Oshpaz'");
  expect(cook).toEqual({ company_name: "", company_tin: null, company_person: true });
  const driver = rows.find((r) => r.title_lat === "Haydovchi")!;
  expect(driver).toMatchObject({ slots: 3, node: true, region: true, district: true });
  // noto'g'ri token — rad etiladi
  await expect(sql("select public.gov_import_batch('wrong-token-0123456789abcdefghijklmn', 'e2erun00000002', '[]'::jsonb)")).rejects.toThrow(/forbidden/);
});

test("ro'yxat va sahifa: manba havolasi; raqam — faqat «Bog'lanish» bosilganda", async ({ page }) => {
  await page.goto("/davlat-vakansiyalar");
  const card = page.locator(`[data-gov-card='${driverId}']`);
  await expect(card).toContainText("Haydovchi");
  await expect(card).toContainText("4 200 000 so'm");
  await expect(card).toContainText("3 ta o'rin");
  await expect(card).toContainText("Toshkent Avtobus Parki");
  await expect(card.locator("[data-gov-source]")).toContainText("ish.mehnat.uz");
  // viloyat bo'yicha (slug pastki chiziqli: tashkent_city)
  await page.goto("/davlat-vakansiyalar?region=tashkent_city");
  await expect(page.locator(`[data-gov-card='${driverId}']`)).toBeVisible();
  await expect(page.locator("[data-gov-card]")).toHaveCount(1);
  await expect(page.locator("[data-gov-summary]")).toContainText("Toshkent shahri");
  // kartadagi «Bog'lanish» — raqam (bosilganda) va ish.mehnat.uz'dagi sahifa (ega: «telefon nomeri bilan saytga olib boradigan tugma»)
  const driverCard = page.locator(`[data-gov-card='${driverId}']`);
  await expect(driverCard.locator("a[href^='tel:']")).toHaveCount(0);
  await driverCard.locator("[data-gov-contact]").click();
  await expect(driverCard.locator("[data-gov-tel]")).toHaveText(/\+998 71 200 00 01/);
  await expect(driverCard.locator("[data-gov-tel]")).toHaveAttribute("href", "tel:+998712000001");
  await expect(driverCard.locator("[data-gov-open]")).toHaveAttribute("href", `https://ish.mehnat.uz/vacancies/${driverExternal}`);

  // vakansiya sahifasi: raqam bosilganda; qadamlar (raqam chiqmasa)
  await page.goto(`/davlat-vakansiya/${driverId}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Haydovchi");
  await expect(page.locator("article")).toContainText("Yo'lovchilarni belgilangan yo'nalishda tashish");
  await expect(page.locator("article")).toContainText("O'rta maxsus");
  await expect(page.locator("article")).toContainText("3 yil");
  await expect(page.locator("[data-gov-steps] li")).toHaveCount(3);
  await expect(page.locator("[data-gov-steps]")).toContainText("OneID");
  const open = page.locator("[data-gov-open]").first();
  await expect(open).toHaveAttribute("href", `https://ish.mehnat.uz/vacancies/${driverExternal}`);
  await expect(open).toHaveAttribute("target", "_blank");
  await expect(page.locator("a[href^='tel:']")).toHaveCount(0);
  await page.locator("[data-gov-contact]").click();
  await expect(page.locator("[data-gov-tel]")).toHaveText(/\+998 71 200 00 01/);
  // firibgarlikdan eslatma (2026-12-26): pul to'lamang, karta va SMS kod; maqola havolasi; shikoyat tugmasi yo'q (manba — davlat bazasi)
  const safety = page.locator("[data-safety-note]");
  await expect(safety).toContainText("oldindan pul to'lamang");
  await expect(safety).toContainText("SMS kod");
  await expect(safety.getByRole("link", { name: "Firibgar e'lonni qanday tanish mumkin" })).toHaveAttribute("href", "/maslahatlar/firibgar-elonlarni-ajratish");
  await expect(safety.getByRole("button")).toHaveCount(0);

  // raqami yo'q vakansiya — «raqam bizda yo'q», ish.mehnat.uz havolasi
  const [sew] = await sql<{ id: number }>("select id from public.gov_vacancies where title_lat = 'Tikuvchi'");
  await page.goto(`/davlat-vakansiya/${sew!.id}`);
  await page.locator("[data-gov-contact]").click();
  await expect(page.locator("[data-gov-phones='0']")).toContainText("ish.mehnat.uz");
  await expect(page.locator("[data-gov-tel]")).toHaveCount(0);

  const robots = await page.locator("meta[name='robots']").getAttribute("content");
  expect(robots).toContain("noindex");
});

test("chat: haydovchi qidirilsa — davlat bazasidagi vakansiya ham ko'rsatiladi", async ({ page, context }) => {
  test.setTimeout(60_000);
  await asGuest(context);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_place" });
  await page.goto("/");
  await chatSend(page, "haydovchi ishi kerak");
  await settled(page);
  const gov = lastAi(page).locator("[data-guided-gov]");
  await expect(gov).toBeVisible();
  await expect(gov).toContainText("ish.mehnat.uz");
  await expect(gov.locator(`[data-gov-card='${driverId}']`)).toContainText("Haydovchi");
});

test("qidiruv sahifasi: davlat bazasi bloki (kasb bo'yicha)", async ({ page }) => {
  const [node] = await sql<{ id: string }>("select id from public.profession_nodes where name_uz = 'Tikuvchi' and is_active limit 1");
  await page.goto(`/search?mode=jobs&p=${node!.id}&region=all`);
  const list = page.locator("[data-gov-list]");
  await expect(list).toBeVisible();
  await expect(list).toContainText("Tikuvchi");
  await expect(list).toContainText("Andijon Tikuv Fabrikasi");
  await expect(list).not.toContainText("Haydovchi");
});

test("«Barcha bo'sh ish o'rinlari»: tepada ko'k qator — davlat bazasidagilar bo'limiga", async ({ page }) => {
  // bizda bitta faol vakansiya bo'lsin — davlat bazasidagilar uning ostida, tepada ko'k qator
  const TITLE = "Haydovchi (GOV E2E)";
  await sql(`insert into public.employer_profiles (profile_id, employer_type, display_name, onboarding_completed_at) values ($1, 'person', 'Dilnoza opa', now()) on conflict (profile_id) do nothing`, [USERS.employer]);
  await sql(
    `insert into public.vacancies (owner_profile_id, title, region_id, description, status, salary_from, salary_to, salary_type, published_at, expires_at)
     select $1, $2, r.id, 'Sinov e''loni: shahar ichida yuk tashish, B toifa', 'active', 5000000, 7000000, 'monthly', now(), now() + interval '10 days'
     from public.regions r where r.slug = 'tashkent_city'`,
    [USERS.employer, TITLE],
  );
  try {
    await page.goto("/search?mode=jobs&any=1&region=all");
    await expect(page.getByText(TITLE)).toBeVisible();
    const more = page.locator("[data-gov-more]");
    await expect(more).toBeVisible();
    await expect(more).toContainText("ish.mehnat.uz");
    await more.click();
    await expect(page).toHaveURL(/#davlat$/);
    await expect(page.locator("#davlat")).toBeInViewport();
  } finally {
    await sql("delete from public.vacancies where title = $1", [TITLE]);
  }
});

test("bosh sahifa: kartochkalar qatorida «Davlat tashkilotlarida ish» paneli", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await page.goto("/");
  const tile = page.locator("[data-hero-gov]");
  await expect(tile).toBeVisible();
  await expect(tile).toContainText("Davlat idoralarida ish");
  await expect(tile.locator("[data-hero-gov-count]")).toHaveText("4");
  await tile.click();
  await expect(page).toHaveURL(/\/davlat-vakansiyalar$/);
});

test("chat: uzun tashkilot nomi kartani ekrandan chiqarmaydi", async ({ page, context }) => {
  test.setTimeout(60_000);
  await asGuest(context);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_place" });
  await page.goto("/");
  await chatSend(page, "tikuvchi ishi kerak");
  await settled(page);
  const card = lastAi(page).locator("[data-guided-gov] [data-gov-card]").first();
  await expect(card).toBeVisible();
  const vw = page.viewportSize()!.width;
  const box = (await card.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(vw);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});
