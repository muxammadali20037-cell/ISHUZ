import { expect, test } from "@playwright/test";
import { USERS, asGuest, sql } from "../support";

/**
 * Google «Ishlar» va Yandex (ega, 2026-12-01: "odamlar «ish kerak» deb izlasa bizning sayt chiqsin"):
 *  - vakansiya sahifasidagi JobPosting: tavsif HTML'da (paragraf, ro'yxat), directApply — halol false (ariza uchun kirish kerak),
 *    muddat (validThrough), manzil (UZ); muddati o'tsa — belgi yo'q;
 *  - IndexNow kalit fayli: kalit sozlanmagan stendda — 404 (kalit bo'lsa — matn sifatida).
 */
test.describe.configure({ mode: "serial" });

test("vakansiya: JobPosting — HTML tavsif, directApply false, muddat va manzil; muddati o'tsa — yo'q", async ({ page, context }) => {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  const [n] = await sql<{ id: string }>("select id from public.profession_nodes where name_uz = 'Buxgalter' and selectable limit 1");
  const [v] = await sql<{ id: string; slug: string }>(
    `insert into public.vacancies (owner_profile_id, title, region_id, description, status, profession_node_id, salary_negotiable, published_at, expires_at)
     values ($1, 'Buxgalter', $2, E'## Vazifalar\\n- Hisob yuritish\\n- **Soliq** hisobotlari\\n\\nIsh vaqti 9 dan 18 gacha', 'active', $3, true, now(), now() + interval '10 days')
     returning id, slug`,
    [USERS.employer, r!.id, n!.id],
  );
  try {
    await asGuest(context);
    await page.goto(`/jobs/${v!.slug}`);
    const blocks = await page.locator("script[type='application/ld+json']").allInnerTexts();
    const job = blocks.map((b) => JSON.parse(b) as Record<string, unknown>).find((d) => d["@type"] === "JobPosting");
    expect(job).toBeTruthy();
    expect(job!.description).toBe("<h3>Vazifalar</h3><ul><li>Hisob yuritish</li><li><strong>Soliq</strong> hisobotlari</li></ul><p>Ish vaqti 9 dan 18 gacha</p>");
    expect(job!.directApply).toBe(false);
    expect(typeof job!.validThrough).toBe("string");
    expect((job!.jobLocation as { address: { addressCountry: string } }).address.addressCountry).toBe("UZ");
    expect(job!.url).toMatch(new RegExp(`/jobs/${v!.slug}$`));

    await sql("update public.vacancies set expires_at = now() - interval '1 hour' where id = $1", [v!.id]);
    await page.goto(`/jobs/${v!.slug}`);
    const after = await page.locator("script[type='application/ld+json']").allInnerTexts();
    expect(after.some((b) => b.includes('"JobPosting"'))).toBe(false);
  } finally {
    await sql("delete from public.vacancies where id = $1", [v!.id]);
  }
});

test("IndexNow kalit fayli: kalit sozlanmagan — 404", async ({ request }) => {
  const res = await request.get("/indexnow-key.txt");
  expect(res.status()).toBe(404);
});

test("sitemap.xml — to'g'ri XML: xom «&» yo'q, hreflang manzillari &amp; bilan, brauzer xatosiz o'qiydi", async ({ page }) => {
  // 2026-12-01: Search Console "Ошибка разбора, строка 114" — `?category=it&lang=ru` dagi xom `&` butun faylni buzgan edi.
  // Kirillcha slug kodlanishi — src/lib/seo.test.ts (stendda sitemap build paytida keshlanadi, yangi vakansiya ko'rinmaydi)
  await page.goto("/help");
  const xml = await (await page.request.get("/sitemap.xml")).text();
  expect(xml).not.toMatch(/&(?!amp;|apos;|quot;|lt;|gt;)/);
  expect(xml).not.toContain("&amp;amp;");
  const parsed = await page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    const hrefs = [...doc.getElementsByTagName("xhtml:link")].map((l) => l.getAttribute("href") ?? "");
    return { error: doc.getElementsByTagName("parsererror").length > 0, urls: doc.getElementsByTagName("url").length, hrefs };
  }, xml);
  expect(parsed.error).toBe(false);
  expect(parsed.urls).toBeGreaterThan(10);
  expect(xml).toContain("/jobs?category=");
  // XML o'qilgandan keyin — oddiy `&` (ya'ni ikki marta escape qilinmagan)
  expect(parsed.hrefs.some((h) => /\/jobs\?category=[\w-]+&lang=ru$/.test(h))).toBe(true);
});
