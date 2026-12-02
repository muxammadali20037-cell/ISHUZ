import { expect, test } from "@playwright/test";
import { USERS, asGuest, sql } from "../support";

/**
 * Ilova ko'rinishi (ega, 2026-12-02: "ilova qulay, professional ko'rinishda, xatolarsiz bo'lishi kerak"):
 *  - /jobs kartasi: maosh ham, grafik ham "kelishiladi" bo'lsa — "Kelishiladi" bir marta (avval ikki marta chiqardi);
 *  - logotipsiz kompaniya belgisi: harflar serverda chiziladi — JS yuklanguncha bo'sh to'rtburchak turmaydi.
 */
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

const TITLE = "Qwertyx sinov ishi";

test.beforeEach(async () => {
  await sql("delete from public.vacancies where title = $1", [TITLE]);
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  await sql(
    `insert into public.vacancies (owner_profile_id, title, region_id, description, status, salary_negotiable, schedule, published_at, expires_at)
     values ($1, $2, $3, 'Sinov e''loni: ombor, yuk qabul qilish va hisob', 'active', true, 'negotiable', now(), now() + interval '10 days')`,
    [USERS.employer, TITLE, r!.id],
  );
});

test.afterAll(async () => {
  await sql("delete from public.vacancies where title = $1", [TITLE]);
});

test("/jobs kartasi: «Kelishiladi» bir marta; kompaniya harflari serverda chiziladi (JS'gacha bo'sh to'rtburchak yo'q)", async ({ context }) => {
  await asGuest(context);
  // server HTML'i: belgi harflari shu yerda bo'lishi kerak (avval Radix ularni faqat JS yuklangach chizardi)
  const html = await (await context.request.get(`/jobs?q=${encodeURIComponent(TITLE)}`)).text();
  const art = html.slice(html.indexOf(`aria-label="${TITLE}"`) - 400);
  expect(art.slice(0, 1600)).toMatch(/rounded-xl size-14[^>]*>(<!-- -->)?<span[^>]*>[^<]{1,2}<\/span>/);

  const page = await context.newPage();
  await page.goto(`/jobs?q=${encodeURIComponent(TITLE)}`);
  const card = page.locator("article").filter({ has: page.getByRole("heading", { name: TITLE }) });
  await expect(card).toHaveCount(1);
  await expect(card.getByText("Kelishiladi", { exact: true })).toHaveCount(1);
});
