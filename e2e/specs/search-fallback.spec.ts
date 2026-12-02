import { expect, test } from "@playwright/test";
import { USERS, asGuest, sql } from "../support";

/**
 * Audit (ega, 2026-12-02: "qidir, qulaylik ko'paytir"): prod'da matnli qidiruv bo'sh chiqardi —
 *  · "psixolog" — «Психолог» (kirillda yozilgan) vakansiya topilmasdi;
 *  · "oshpas" (imlo xatosi) — «Oshpaz» topilmasdi;
 *  · "haydovchi" — B toifa bo'limiga torayib, bo'limsiz «Haydovchi» vakansiyalari chiqmasdi.
 */
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

const TAG = "audit2-";

async function vacancy(title: string, nodeSlug: string, withSub = true) {
  const [n] = await sql<{ id: string; category_id: string | null; subcategory_id: string | null }>(
    "select id, category_id, subcategory_id from public.profession_nodes where slug = $1",
    [nodeSlug],
  );
  expect(n, `profession node ${nodeSlug}`).toBeTruthy();
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  await sql(
    `insert into public.vacancies (owner_profile_id, title, region_id, description, status, profession_node_id, category_id, subcategory_id, salary_from, salary_type, published_at, expires_at)
     values ($1, $2, $3, $4, 'active', $5, $6, $7, 3000000, 'monthly', now(), now() + interval '10 days')`,
    [USERS.employer, title, r!.id, `${TAG} sinov e'loni: ish joyi va shartlar`, n!.id, n!.category_id, withSub ? n!.subcategory_id : null],
  );
}

test.beforeEach(async () => {
  await sql("delete from public.vacancies where description like $1", [`${TAG}%`]);
});
test.afterAll(async () => {
  await sql("delete from public.vacancies where description like $1", [`${TAG}%`]);
});

test("kirillda yozilgan vakansiya lotin so'rov bilan topiladi; imlo xatosi bilan ham", async ({ context }) => {
  await vacancy("Психолог", "medicine-psychologist");
  await vacancy("Oshpaz", "restaurant-cook");
  await asGuest(context);
  const page = await context.newPage();

  await page.goto("/jobs?q=psixolog");
  await expect(page.locator("article").filter({ has: page.getByRole("heading", { name: "Психолог" }) })).toHaveCount(1);
  // "tushundim" qatori va aynan so'z bilan qidirish havolasi
  await expect(page.getByText("«psixolog» — tushundim, filtrlar qo'yildi.")).toBeVisible();

  await page.goto("/jobs?q=oshpas");
  await expect(page.locator("article").filter({ has: page.getByRole("heading", { name: "Oshpaz" }) })).toHaveCount(1);
});

test("«haydovchi» — butun soha: bo'limi yo'q haydovchi vakansiyasi ham chiqadi", async ({ context }) => {
  const [node] = await sql<{ slug: string }>("select n.slug from public.profession_nodes n join public.categories c on c.id = n.category_id where c.slug = 'driver' and n.subcategory_id is null and n.selectable order by (n.name_uz = 'Haydovchi') desc limit 1");
  test.skip(!node, "stendda bo'limsiz haydovchi kasbi yo'q");
  await vacancy("Haydovchi kerak", node!.slug, false);
  await asGuest(context);
  const page = await context.newPage();
  await page.goto("/jobs?q=haydovchi");
  await page.waitForURL(/category=driver/);
  expect(new URL(page.url()).searchParams.get("subcategory")).toBeNull();
  await expect(page.locator("article").filter({ has: page.getByRole("heading", { name: "Haydovchi kerak" }) })).toHaveCount(1);
});
