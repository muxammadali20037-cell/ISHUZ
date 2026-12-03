import { expect, test } from "@playwright/test";
import { USERS, asGuest, sql } from "../support";

/**
 * 0101 · manzillar faqat lotincha. Kirill sarlavhali e'lon va kompaniya lotin manzil oladi; eski (kirill) manzil saqlanadi
 * va 308 bilan yangisiga yo'naltiriladi — kanal postlari, ulashilgan havolalar va Google indeksi buzilmaydi.
 */
const NAME = "Мухаммадали Е2Е";
const OLD_COMPANY = "олға-е2е";

test.beforeEach(async () => {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  await sql("delete from public.companies where name = $1", [NAME]);
  await sql(
    `insert into public.employer_profiles (profile_id, employer_type, display_name, onboarding_completed_at)
     values ($1, 'company', 'Dilnoza opa', now()) on conflict (profile_id) do nothing`,
    [USERS.employer],
  );
});
test.afterEach(async () => {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  await sql("delete from public.companies where name = $1", [NAME]);
});

test("kirill sarlavha → lotin manzil; eski kirill manzil 308 bilan yangisiga (sahifa, rasm, kompaniya)", async ({ page, context }) => {
  await asGuest(context);
  const [co] = await sql<{ id: string; slug: string }>("insert into public.companies (name, created_by) values ($1, $2) returning id, slug", [NAME, USERS.employer]);
  expect(co!.slug).toBe("muxammadali-e2e");
  const [v] = await sql<{ id: string; slug: string }>(
    `insert into public.vacancies (owner_profile_id, company_id, title, region_id, district_id, category_id, description, status, salary_from, salary_type, schedule, published_at, expires_at)
     select $1, $2, 'Ҳамшира керак', r.id, d.id, c.id, 'Tajribali hamshira kerak, smenali ish.', 'active', 5000000, 'monthly', '2_2', now(), now() + interval '10 days'
     from public.regions r join public.districts d on d.region_id = r.id and d.name_uz = 'Chilonzor tumani'
     cross join (select id from public.categories where slug = 'restaurant') c where r.slug = 'tashkent_city'
     returning id, slug`,
    [USERS.employer, co!.id],
  );
  expect(v!.slug).toMatch(/^hamshira-kerak-muxammadali-e2e-toshkent-shahri-[0-9a-f]{6}$/);

  // 0101 dan oldingi holat: kirill manzil — qayta yasatamiz, eskisi tarixga yoziladi
  const oldSlug = `ҳамшира-керак-мухаммадали-е2е-toshkent-shahri-${v!.slug.slice(-6)}`;
  await sql("update public.vacancies set slug = $2 where id = $1", [v!.id, oldSlug]);
  await sql("update public.vacancies set slug = null where id = $1", [v!.id]);
  await sql("update public.companies set slug = $2 where id = $1", [co!.id, OLD_COMPANY]);
  await sql("update public.companies set slug = null where id = $1", [co!.id]);

  for (const ua of [undefined, "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"]) {
    const res = await page.request.get(`/jobs/${encodeURIComponent(oldSlug)}`, { maxRedirects: 0, headers: ua ? { "user-agent": ua } : {} });
    if (ua) {
      // qidiruv boti — haqiqiy 308 (Google eski manzilni yangisiga almashtiradi)
      expect(res.status()).toBe(308);
      expect(res.headers()["location"]).toBe(`/jobs/${v!.slug}`);
    } else {
      expect([200, 307, 308]).toContain(res.status());
    }
  }
  await page.goto(`/jobs/${encodeURIComponent(oldSlug)}`);
  await expect(page).toHaveURL(new RegExp(`/jobs/${v!.slug}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ҳамшира керак");

  const img = await page.request.get(`/api/promo/vacancy/${encodeURIComponent(oldSlug)}?f=og`, { maxRedirects: 0 });
  expect(img.status()).toBe(308);
  expect(img.headers()["location"]).toContain(`/api/promo/vacancy/${v!.slug}?f=og`);

  await page.goto(`/company/${encodeURIComponent(OLD_COMPANY)}`);
  await expect(page).toHaveURL(/\/company\/muxammadali-e2e$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(NAME);

  // noma'lum kirill manzil — yo'naltirish ixtiro qilinmaydi (oddiy "topilmadi" sahifasi)
  const unknown = await page.request.get(`/jobs/${encodeURIComponent("йўқ-манзил-000000")}`, { maxRedirects: 0 });
  expect(unknown.status()).not.toBe(308);
  expect(unknown.headers()["location"]).toBeUndefined();
});
