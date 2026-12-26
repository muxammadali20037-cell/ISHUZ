import { expect, test } from "@playwright/test";
import { USERS, asGuest, loginAs, sql } from "../support";

/**
 * Ega (2026-12-26): «odamlar ishonishi, ko'plab yaxshiliklar qilish uchun» — 1) ishchiga kuniga bitta xabar: kasbi va viloyati
 * bo'yicha yangi vakansiyalar (0120), 2) firibgarlikdan eslatma vakansiya sahifasida, 3) ochiq raqamlar (/raqamlar).
 */
test.use({ serviceWorkers: "block" });

const TITLE = "E2E Ishonch Omborchi";
const digits = (s: string | null) => (s ?? "").replace(/\D/g, "");

test.beforeAll(async () => {
  await sql("delete from public.vacancies where title = $1", [TITLE]);
  await sql(
    `insert into public.vacancies (owner_profile_id, title, region_id, description, status, salary_from, salary_type, published_at, expires_at)
     select $1, $2, r.id, 'Sinov e''loni: omborda tovar qabul qilish', 'active', 4000000, 'monthly', now(), now() + interval '10 days'
     from public.regions r where r.slug = 'tashkent_city'`,
    [USERS.employer, TITLE],
  );
});

test.afterAll(async () => {
  await sql("delete from public.vacancies where title = $1", [TITLE]);
  await sql("delete from public.notifications where profile_id = $1 and payload->>'kind' = 'job_digest'", [USERS.workerA]);
});

test("vakansiya sahifasi: firibgarlikdan eslatma, shikoyat va maqola; egasi o'z e'lonida ko'rmaydi", async ({ page, context }) => {
  await asGuest(context);
  const [v] = await sql<{ slug: string }>("select slug from public.vacancies where title = $1", [TITLE]);
  await page.goto(`/jobs/${v!.slug}`);
  const note = page.locator("[data-safety-note]:visible");
  await expect(note).toHaveCount(1);
  await expect(note).toContainText("hech qachon oldindan pul to'lamang");
  await expect(note).toContainText("Karta raqami, CVV va SMS kodni hech kimga aytmang");
  // mehmonga — kirish sahifasiga havola (kirgach shikoyat oynasi)
  await expect(note.getByRole("link", { name: "Shikoyat qilish" })).toHaveAttribute("href", /^\/auth\?next=/);
  await expect(note.getByRole("link", { name: "Firibgar e'lonni qanday tanish mumkin" })).toHaveAttribute("href", "/maslahatlar/firibgar-elonlarni-ajratish");

  // telefon: aloqa kartasidan keyin, bitta
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("[data-safety-note]:visible")).toHaveCount(1);

  await loginAs(context, USERS.employer, "aal2");
  await page.goto(`/jobs/${v!.slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(TITLE);
  await expect(page.locator("[data-safety-note]")).toHaveCount(0);
});

test("ochiq raqamlar: bazadagi haqiqiy sonlar va haftalik diagramma; «Biz haqimizda» va footer'dan havola", async ({ page, context }) => {
  await asGuest(context);
  const [c] = await sql<{ users: string; vac: string; gov: string }>(
    `select (select count(*) from public.profiles)::text as users,
            (select count(*) from public.vacancies where status = 'active' and (expires_at is null or expires_at > now()))::text as vac,
            (select count(*) from public.gov_vacancies where active)::text as gov`,
  );
  const res = await page.goto("/raqamlar");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ochiq raqamlar");
  await expect(page.locator("[data-numbers-updated]")).toContainText("Yangilangan:");
  expect(digits(await page.locator("[data-number='users'] dd").first().textContent())).toBe(c!.users);
  expect(digits(await page.locator("[data-number='vacancies'] dd").first().textContent())).toBe(c!.vac);
  expect(digits(await page.locator("[data-number='gov'] dd").first().textContent())).toBe(c!.gov);
  await expect(page.locator("[data-number='hired']")).toContainText("Telefon orqali kelishilganlari");
  await expect(page.locator("[data-numbers-weekly] li")).toHaveCount(8);
  await expect(page.locator("[data-numbers-weekly] li").last()).toContainText("Shu hafta");
  // shaxsiy ma'lumot yo'q
  await expect(page.locator("main")).not.toContainText("+998");

  await page.goto("/about");
  await expect(page.locator("[data-about-numbers]")).toHaveAttribute("href", "/raqamlar");
  await page.goto("/");
  await expect(page.locator("footer a[href='/raqamlar']")).toHaveText("Ochiq raqamlar");
});

test("ishchiga kunlik xabar: bildirishnomalarda kasb, viloyat, son va to'xtatish yo'li", async ({ page, context }) => {
  await sql("delete from public.notifications where profile_id = $1 and payload->>'kind' = 'job_digest'", [USERS.workerA]);
  await sql("select public.notify($1, 'system', $2::jsonb, $3)", [
    USERS.workerA,
    JSON.stringify({ kind: "job_digest", count: 3, own: 1, gov: 2, label: "Haydovchi", label_ru: "Водитель", region: "Toshkent shahri", region_ru: "г. Ташкент" }),
    "/davlat-vakansiyalar",
  ]);
  await loginAs(context, USERS.workerA, "aal2");
  await page.goto("/notifications");
  await expect(page.getByText("«Haydovchi» bo'yicha yangi ishlar")).toBeVisible();
  await expect(page.getByText(/Toshkent shahri: 3 ta yangi vakansiya\. Shundan 2 tasi — davlat bazalaridan/)).toBeVisible();
  await expect(page.getByText(/e'loningizni to'xtatib qo'ying/).first()).toBeVisible();
});
