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
  // XML o'qilgandan keyin — oddiy `&` (ikki marta escape qilinmagan). Soha/hudud sahifalari faqat e'loni bo'lsa kiradi,
  // stendda sitemap build paytida (e'lonsiz) keshlanadi — shuning uchun `?category=…&lang=ru` bo'lsa tekshiriladi
  const langHrefs = parsed.hrefs.filter((h) => /[?&]lang=/.test(h));
  expect(langHrefs.length).toBeGreaterThan(10);
  // kirill (uz-Cyrl, ?lang=oz) ham — «кунлик иш» kabi qidiruvlar uchun (2026-12)
  for (const h of langHrefs) expect(h).toMatch(/^[^&]*\?(?:[\w-]+=[\w-]+&)?lang=(oz|ru|en)$/);
  expect(langHrefs.some((h) => h.endsWith("lang=oz"))).toBe(true);
});

test("soha sahifasi: bo'sh — noindex; e'lon bor — indekslanadi, tavsifda son va e'lon nomi", async ({ page }) => {
  // bo'sh sahifa Google oldida saytga zarar qiladi (sifatsiz kontent) — sitemap'dan ham chiqarilgan (listing-seo.ts)
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  const [c] = await sql<{ id: string; slug: string }>(
    `select c.id, c.slug from public.categories c
      where c.is_active and not exists (select 1 from public.vacancies v where v.category_id = c.id and v.status = 'active')
      order by c.sort_order limit 1`,
  );
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  await page.goto(`/jobs?category=${c!.slug}`);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

  const [v] = await sql<{ id: string }>(
    `insert into public.vacancies (owner_profile_id, title, region_id, category_id, description, status, salary_negotiable, published_at, expires_at, slug)
     values ($1, 'Omborchi', $2, $3, 'Omborga omborchi kerak', 'active', true, now(), now() + interval '10 days', 'omborchi-e2e-' || substr(md5(random()::text), 1, 6))
     returning id`,
    [USERS.employer, r!.id, c!.id],
  );
  try {
    await page.goto(`/jobs?category=${c!.slug}`);
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /1 ta faol vakansiya — Omborchi\./);
  } finally {
    await sql("delete from public.vacancies where id = $1", [v!.id]);
  }
});

test("ro'yxat sahifasining h1'i mavzuga mos va odamlar yozadigan shaklda («Toshkentda ish», «Работа в Ташкенте»)", async ({ page }) => {
  await page.goto("/jobs?region=tashkent_city");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText("Toshkentda ish — yangi vakansiyalar");
  await page.goto("/jobs?region=tashkent_city&lang=ru");
  await expect(page.locator("h1")).toHaveText("Работа в Ташкенте — свежие вакансии");
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await page.goto("/jobs?category=construction&lang=ru");
  await expect(page.locator("h1")).toHaveText(/^Строительство — работа и вакансии$/);
  await page.goto("/jobs?lang=uz");
  await expect(page.locator("h1")).toHaveText("Ish e'lonlari va vakansiyalar O'zbekistonda");
});

test("kasb sahifasi: kamida 3 ta e'lon — o'z canonical'i va sarlavhasi; kam bo'lsa — canonical soha sahifasiga", async ({ page }) => {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  const [n] = await sql<{ id: string; slug: string; category_id: string; cat: string }>(
    `select pn.id, pn.slug, pn.category_id, c.slug as cat from public.profession_nodes pn join public.categories c on c.id = pn.category_id
      where pn.name_uz = 'Buxgalter' and pn.selectable limit 1`,
  );
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  const add = () =>
    sql<{ id: string }>(
      `insert into public.vacancies (owner_profile_id, title, region_id, category_id, profession_node_id, description, status, salary_negotiable, published_at, expires_at, slug)
       values ($1, 'Buxgalter', $2, $3, $4, 'Buxgalteriyaga buxgalter kerak', 'active', true, now(), now() + interval '10 days', 'buxgalter-e2e-' || substr(md5(random()::text), 1, 6))
       returning id`,
      [USERS.employer, r!.id, n!.category_id, n!.id],
    );
  const url = `/jobs?category=${n!.cat}&profession=${n!.slug}`;
  const ids: string[] = [];
  try {
    ids.push((await add())[0]!.id);
    await page.goto(url);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`/jobs\\?category=${n!.cat}$`));
    await expect(page.locator("h1")).toHaveText("Buxgalter — ish e'lonlari va vakansiyalar");

    ids.push((await add())[0]!.id, (await add())[0]!.id);
    await page.goto(url);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`/jobs\\?category=${n!.cat}&profession=${n!.slug}$`));
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /^Buxgalter: 3 ta faol vakansiya — Buxgalter\./);
    // kasb + hudud ham indekslanadi (soha+kasb bitta filtr)
    await page.goto(`${url}&region=tashkent_city`);
    await expect(page.locator("h1")).toHaveText("Buxgalter — Toshkentda ish");
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  } finally {
    await sql("delete from public.vacancies where id = any($1::uuid[])", [ids]);
  }
});

test("bosh sahifa: WebSite va Organization belgilari — Google'da sayt nomi «Ish topdim» va logotip", async ({ page }) => {
  // 2026-12-01: Google natijasida "ishtopdim.uz" va globus chiqqan — bosh sahifada belgilar yo'q edi
  await page.goto("/");
  const raw = await page.locator("script[data-site-jsonld]").first().textContent();
  const [site, org] = JSON.parse(raw ?? "[]") as Record<string, unknown>[];
  expect(site).toMatchObject({ "@type": "WebSite", name: "Ish topdim", url: "http://localhost:3300/" });
  expect(org).toMatchObject({ "@type": "Organization", name: "Ish topdim" });
  expect((org!.logo as { url: string }).url).toBe("http://localhost:3300/icons/icon-512.png");
  expect((await page.request.get("/icons/icon-512.png")).status()).toBe(200);
  expect((await page.request.get("/favicon.ico")).status()).toBe(200);
});

test("butun ro'yxat (/jobs): sarlavha va aniq sonli tavsif; e'lon bo'lmasa ham noindex emas", async ({ page }) => {
  await page.goto("/jobs");
  await expect(page).toHaveTitle("Ish e'lonlari va vakansiyalar O'zbekistonda · Ish topdim");
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  const desc = await page.locator('meta[name="description"]').getAttribute("content");
  // stendda e'lon bo'lsa — "O'zbekiston: N ta faol vakansiya — …", bo'lmasa — umumiy tavsif
  expect(desc).toMatch(/^(O'zbekiston: \d+ ta faol vakansiya — .+\. Maosh, grafik va tuman bo'yicha tanlang\.|O'zbekiston bo'ylab faol vakansiyalar\..*)$/);
});

test("xizmat turi sahifasi (?k=…): qidiruvga mos sarlavha, tavsif, canonical va qisqa matn; filtrli variant — noindex; sitemap'da", async ({ page }) => {
  // 2026-12-26: Search Console — xizmatlar Google'da deyarli yo'q edi (sarlavha «Santexnik · Xizmatlar», sitemap'da yo'q)
  await page.goto("/ustalar/qidiruv?k=plumber");
  await expect(page).toHaveTitle(/^Santexnik — usta toping yoki xizmatingizni joylang/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /^Santexnik: Toshkent va butun O'zbekiston/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/ustalar\/qidiruv\?k=plumber$/);
  await expect(page.locator('link[rel="alternate"][hreflang="uz-Cyrl"]')).toHaveAttribute("href", /k=plumber&lang=oz$/);
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  await expect(page.locator("[data-masters-cat-intro]")).toContainText("Santexnik:");

  await page.goto("/ustalar/qidiruv?k=plumber&lang=oz");
  await expect(page).toHaveTitle(/^Сантехник — уста топинг/);
  // ?lang=oz tilni cookie'ga yozadi — qolgan tekshiruvlar o'zbekcha (lotin) sahifada
  await page.context().clearCookies();

  await page.goto("/ustalar/qidiruv?k=plumber&region=tashkent_city");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator("[data-masters-cat-intro]")).toHaveCount(0);

  await page.goto("/ustalar/bolim/home");
  await expect(page).toHaveTitle(/: usta toping yoki xizmatingizni joylang/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /barcha xizmat turlari/);

  const xml = await (await page.request.get("/sitemap.xml")).text();
  expect(xml).toContain("/ustalar/qidiruv?k=plumber</loc>");
  expect(xml).toMatch(/\/ustalar\/bolim\/home<\/loc>/);
});
