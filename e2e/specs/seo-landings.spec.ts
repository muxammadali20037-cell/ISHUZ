import { expect, test } from "@playwright/test";
import { USERS, asGuest, sql } from "../support";

/**
 * Google'da "kunlik ish", "tajribasiz ish", "masofaviy ish", "rezyume qanday yoziladi" kabi so'rovlar bo'yicha chiqish
 * (ega, 2026-12-05: "faqat «ish topdim uz» desa chiqyapti"):
 *  - ommabop qidiruv sahifalari: bitta h1, FAQPage va BreadcrumbList JSON-LD, mos e'lonlar (kunlik — faqat kunbay haqlilar),
 *    ommabop qidiruvlar havolalari, ruscha versiya;
 *  - maqolalar: ro'yxat va maqola sahifasi, Article JSON-LD, hreflang faqat o'zbekcha, noma'lum maqola — 404;
 *  - sitemap.xml: yangi sahifalar bor.
 */
test.describe.configure({ mode: "serial" });

const jsonLd = async (page: import("@playwright/test").Page) =>
  (await page.locator("script[type='application/ld+json']").allInnerTexts()).map((b) => JSON.parse(b) as Record<string, unknown>);

test("kunlik ish: h1, savol-javob (FAQPage), faqat kunbay e'lonlar, havolalar", async ({ page, context }) => {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  const add = (title: string, salaryType: string) =>
    sql<{ id: string }>(
      `insert into public.vacancies (owner_profile_id, title, region_id, description, status, salary_type, salary_from, published_at, expires_at)
       values ($1, $2, $3, 'Tavsif matni yetarli uzunlikda', 'active', $4, 150000, now(), now() + interval '10 days') returning id`,
      [USERS.employer, title, r!.id, salaryType],
    );
  const ids = [(await add("Yuk tashuvchi kunlik", "daily"))[0]!.id, (await add("Buxgalter oylik", "monthly"))[0]!.id];
  try {
    await asGuest(context);
    await page.goto("/kunlik-ish");
    await expect(page).toHaveTitle(/^Kunlik ish/);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText(/kunlik ish/i);
    const blocks = await jsonLd(page);
    const faq = blocks.find((b) => b["@type"] === "FAQPage") as { mainEntity: unknown[] } | undefined;
    expect(faq?.mainEntity.length).toBeGreaterThanOrEqual(3);
    expect(blocks.some((b) => b["@type"] === "BreadcrumbList")).toBe(true);

    const list = page.getByRole("region", { name: "Yangi e'lonlar" });
    await expect(list.getByText("Yuk tashuvchi kunlik")).toBeVisible();
    await expect(list.getByText("Buxgalter oylik")).toHaveCount(0);
    await expect(page.locator("[data-landing-all]")).toHaveAttribute("href", /pay=daily/);

    const popular = page.locator("[data-popular-searches]");
    await expect(popular.getByRole("link", { name: "Toshkentda ish" })).toHaveAttribute("href", /region=tashkent_city/);
    await expect(popular.getByRole("link", { name: "Tajribasiz ish" })).toHaveAttribute("href", "/tajribasiz-ish");
    await expect(popular.getByRole("link", { name: "Kunlik ish", exact: true })).toHaveCount(0);
    await expect(popular.getByRole("link", { name: "Maslahatlar" })).toHaveAttribute("href", "/maslahatlar");
  } finally {
    await sql("delete from public.vacancies where id = any($1)", [ids]);
  }
});

test("tajribasiz, masofaviy, yarim kunlik: sahifa ochiladi; ruscha versiya va hreflang", async ({ page }) => {
  for (const path of ["/tajribasiz-ish", "/masofaviy-ish", "/yarim-kunlik-ish"]) {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${path}$`));
  }
  await page.goto("/masofaviy-ish?lang=ru");
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page).toHaveTitle(/Удалённая работа/);
  await expect(page.locator('link[rel="alternate"][hreflang="ru"]')).toHaveAttribute("href", /\/masofaviy-ish\?lang=ru$/);
});

test("maslahatlar: ro'yxat, maqola (Article JSON-LD, hreflang faqat o'zbekcha), noma'lum — 404", async ({ page }) => {
  await page.goto("/maslahatlar");
  await expect(page.locator("h1")).toHaveText("Ish qidiruvchilar uchun maslahatlar");
  const cards = page.locator("[data-article-card]");
  expect(await cards.count()).toBeGreaterThanOrEqual(5);

  await page.goto("/maslahatlar/rezyume-yozish");
  await expect(page.locator("h1")).toHaveText("Rezyumeni qanday yozish kerak");
  await expect(page).toHaveTitle(/^Rezyume qanday yoziladi/);
  const article = (await jsonLd(page)).find((b) => b["@type"] === "Article");
  expect(article).toMatchObject({ headline: "Rezyumeni qanday yozish kerak", inLanguage: "uz" });
  await expect(page.locator('link[rel="alternate"][hreflang="ru"]')).toHaveCount(0);
  await expect(page.locator('link[rel="alternate"][hreflang="uz-Cyrl"]')).toHaveAttribute("href", /\?lang=oz$/);
  await expect(page.locator("[data-article-related] a").first()).toBeVisible();

  // ruscha interfeys: matn o'zbekcha, izoh bor, canonical — o'zbekcha sahifa
  await page.goto("/maslahatlar/rezyume-yozish?lang=ru");
  await expect(page.locator("[data-articles-lang-note]")).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/maslahatlar\/rezyume-yozish$/);

  // kirillcha
  await page.goto("/maslahatlar/rezyume-yozish?lang=oz");
  await expect(page.locator("h1")).toHaveText("Резюмени қандай ёзиш керак");

  const res = await page.goto("/maslahatlar/yoq-maqola");
  expect(res?.status()).toBe(404);
});

test("sitemap.xml: ommabop qidiruv sahifalari va maqolalar", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  for (const p of ["/kunlik-ish", "/tajribasiz-ish", "/masofaviy-ish", "/yarim-kunlik-ish", "/maslahatlar", "/maslahatlar/rezyume-yozish"]) {
    expect(xml).toContain(`${p}</loc>`);
  }
});
