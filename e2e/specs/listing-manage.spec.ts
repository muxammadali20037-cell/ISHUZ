import { expect, test, type Page } from "@playwright/test";
import { USERS, asGuest, asMode, loginAs, sql, streamed } from "../support";

/*
 * Ega (2026-12-14, «Final UX redesign»): «E'lonlarim» — to'rtta holat (Faol · To'xtatilgan · Yakunlangan · Qoralama),
 * har kartada nomi, joylashuvi, holati, ko'rishlar, murojaatlar va «⋮» menyu (Tahrirlash · To'xtatish · Qayta
 * faollashtirish · O'chirish). Barcha amallar bazada haqiqatan o'zgaradi; o'chirish — tasdiqlash bilan, e'lon yashiriladi.
 * «Fikr» tugmasi surib qo'yilgan joyida turadi.
 */
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

const TAG = "LM-e2e";
const menu = (page: Page) => page.locator("[data-listing-menu-content]");
/**
 * ⋮ menyu → amal. Oldingi amaldan keyingi kech server yangilanishi kartani qayta chizsa menyu yopiladi (CI, 2026-12-15:
 * «element was detached») — menyu yo'q bo'lsa qayta ochiladi.
 */
async function act(page: Page, card: ReturnType<Page["locator"]>, item: string) {
  await expect(async () => {
    if (!(await menu(page).isVisible())) await card.locator("[data-listing-menu]").click({ timeout: 5_000 });
    await menu(page).getByRole("menuitem", { name: item }).click({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
}
const tab = (page: Page, b: string) => page.locator(`[data-bucket-tab='${b}']`);
/** amaldan keyin — yangi yorliq serverdan kelguncha kutiladi (manzil o'zgargani yetmaydi: eski sahifa hali ekranda bo'lishi mumkin) */
async function landed(page: Page, url: RegExp, bucket: string) {
  await page.waitForURL(url);
  await expect(page.locator("[data-my-listings-page]")).toHaveAttribute("data-bucket", bucket);
  await expect(tab(page, bucket)).toHaveAttribute("aria-current", "page");
}

async function cleanup() {
  await sql("delete from public.vacancies where owner_profile_id = $1 and title like $2", [USERS.employer, `${TAG}%`]);
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerB]);
}
test.beforeEach(cleanup);
test.afterAll(cleanup);

test("ish beruvchi: to'xtatish → qayta faollashtirish → o'chirish (tasdiqlash bilan); ko'rishlar va murojaatlar; qoralama", async ({ page, context }) => {
  test.setTimeout(90_000);
  const [v] = await sql<{ id: string; slug: string }>(
    `insert into public.vacancies (owner_profile_id, title, category_id, region_id, description, status, salary_from, salary_type, published_at, expires_at, views_count)
     select $1, $2, c.id, r.id, 'Sinov e''loni: ish joyi tavsifi, grafik va shartlar', 'active', 3000000, 'monthly', now(), now() + interval '10 days', 37
     from public.regions r, public.categories c where r.slug = 'tashkent_city' and c.slug = 'restaurant' returning id, slug`,
    [USERS.employer, `${TAG} oshpaz`],
  );
  await sql(
    `insert into public.vacancies (owner_profile_id, title, region_id, description, status)
     select $1, $2, r.id, 'Qoralama tavsifi', 'draft' from public.regions r where r.slug = 'tashkent_city'`,
    [USERS.employer, `${TAG} qoralama`],
  );
  // ikki kishi raqamni ochgan — murojaatlar 2
  await sql("insert into public.contact_reveals (viewer_profile_id, target_kind, target_id) values ($1, 'vacancy', $3), ($2, 'vacancy', $3)", [USERS.workerA, USERS.workerB, v!.id]);

  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await page.goto("/cabinet/elonlar");
  await streamed(page);
  await expect(page.locator("[data-bucket-tab]")).toHaveText([/^Faol/, /^To'xtatilgan/, /^Yakunlangan/, /^Qoralama/]);
  const card = page.locator("article").filter({ hasText: `${TAG} oshpaz` });
  await expect(card).toContainText("Toshkent");
  await expect(card.locator("[data-listing-views]")).toHaveText("37 ko'rish");
  await expect(card.locator("[data-listing-contacts]")).toHaveText("2 murojaat");

  // To'xtatish — bazada paused, e'lon «To'xtatilgan» yorlig'iga o'tadi (sahifa o'sha yorliqni ochadi)
  await act(page, card, "To'xtatish");
  await landed(page, /holat=toxtatilgan$/, "paused");
  await expect(card).toBeVisible();
  await expect.poll(async () => (await sql<{ s: string }>("select status::text s from public.vacancies where id = $1", [v!.id]))[0]!.s).toBe("paused");
  await expect(tab(page, "paused")).toHaveAttribute("aria-current", "page");

  // Qayta faollashtirish — yana faol, «Faol»ga qaytadi
  await act(page, card, "Qayta faollashtirish");
  await landed(page, /\/cabinet\/elonlar$/, "active");
  await expect(card).toBeVisible();
  // joylash qoidalari bilan qayta chiqadi: darhol faol yoki (ish beruvchi tasdig'i yoqiq bo'lsa) tekshiruvga
  await expect.poll(async () => (await sql<{ s: string }>("select status::text s from public.vacancies where id = $1", [v!.id]))[0]!.s).toMatch(/^(active|pending_review)$/);

  // O'chirish — avval tasdiqlash oynasi; «Yo'q» — hech narsa o'zgarmaydi
  await act(page, card, "O'chirish");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("E'lonni o'chirasizmi?")).toBeVisible();
  await dialog.getByRole("button", { name: "Yo'q, qaytish" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(card).toBeVisible();
  const [still] = await sql<{ d: string | null }>("select deleted_at d from public.vacancies where id = $1", [v!.id]);
  expect(still!.d).toBeNull();
  await act(page, card, "O'chirish");
  await page.getByRole("dialog").getByRole("button", { name: "Ha, o'chirish" }).click();
  await expect(card).toHaveCount(0);
  // bazada qoladi (yashirin), saytda ko'rinmaydi, hech bir yorliqda yo'q
  const [gone] = await sql<{ s: string; d: string | null }>("select status::text s, deleted_at d from public.vacancies where id = $1", [v!.id]);
  expect(gone!.s).toBe("closed");
  expect(gone!.d).not.toBeNull();
  for (const b of ["paused", "finished"]) {
    await tab(page, b).click();
    await expect(page.locator("article").filter({ hasText: `${TAG} oshpaz` })).toHaveCount(0);
  }
  // vakansiya sahifasi endi hech kimga ochilmaydi (egasining o'ziga ham) — «Bu e'lon endi faol emas» va boshqa ishlar
  await page.goto(`/jobs/${v!.slug}`);
  await expect(page.getByRole("heading", { level: 1, name: "Bu e'lon endi faol emas" })).toBeVisible();
  await expect(page.locator("[data-gone-listing='vacancy'] [data-gone-more]")).toHaveAttribute("href", /\/search\?mode=jobs/);

  // Qoralama — «Davom ettirish» tahrir ustasini ochadi
  await page.goto("/cabinet/elonlar?holat=qoralama");
  await streamed(page);
  const draft = page.locator("article").filter({ hasText: `${TAG} qoralama` });
  await expect(draft).toContainText("Qoralama");
  await expect(draft.locator("[data-listing-continue]")).toHaveAttribute("href", /^\/post\/vacancy\?edit=/);
  await draft.locator("[data-listing-menu]").click();
  await expect(menu(page).getByRole("menuitem")).toHaveText(["Davom ettirish", "O'chirish"]);
});

test("ish izlovchi: to'xtatish → qayta faollashtirish → «Ishga joylashdim» (arxiv) → qayta joylash", async ({ page, context }) => {
  test.setTimeout(90_000);
  const [w] = await sql<{ id: string }>(
    `insert into public.worker_profiles (profile_id, headline, region_id, about, is_public, onboarding_completed_at, views_count)
     select $1, $2, r.id, 'Tajribali oshpaz, milliy taomlar', true, now(), 12 from public.regions r where r.slug = 'tashkent_city' returning id`,
    [USERS.workerB, `${TAG} Oshpaz`],
  );
  await sql("insert into public.worker_listing_phones (worker_id, phone) values ($1, '+998901110002')", [w!.id]);
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  await page.goto("/cabinet/elonlar");
  await streamed(page);
  const card = page.locator("[data-my-listing='worker']").filter({ hasText: `${TAG} Oshpaz` });
  await expect(card.locator("[data-listing-views]")).toHaveText("12 ko'rish");
  const pub = async () => (await sql<{ p: boolean; paused: string | null; s: string }>("select is_public p, paused_at paused, status::text s from public.worker_profiles where id = $1", [w!.id]))[0]!;

  await act(page, card, "To'xtatish");
  await landed(page, /holat=toxtatilgan$/, "paused");
  await expect(card).toContainText("To'xtatilgan");
  await expect.poll(async () => (await pub()).p).toBe(false);
  expect((await pub()).paused).not.toBeNull();

  await act(page, card, "Qayta faollashtirish");
  await landed(page, /\/cabinet\/elonlar$/, "active");
  await expect(card).toBeVisible();
  await expect.poll(async () => (await pub()).p).toBe(true);
  expect((await pub()).paused).toBeNull();

  await act(page, card, "Ishga joylashdim");
  await page.getByRole("dialog").getByRole("button", { name: "Ha, topdim" }).click();
  await landed(page, /holat=yakunlangan$/, "finished");
  await expect(card).toContainText("Yakunlangan");
  await expect.poll(async () => (await pub()).s).toBe("not_looking");

  // arxivdan qayta joylash — yana qidiruvda
  await act(page, card, "Qayta joylash");
  await landed(page, /\/cabinet\/elonlar$/, "active");
  await expect(card).toBeVisible();
  await expect.poll(async () => (await pub()).p).toBe(true);
  expect((await pub()).s).toBe("active");
});

test("o'chirilgan ishchi e'loni havolasi (kanal posti, ulashilgan) — «Sahifa topilmadi» emas: tushuntirish va boshqa ishchilar", async ({ page, context }) => {
  const [w] = await sql<{ id: string }>(
    `insert into public.worker_profiles (profile_id, headline, region_id, about, is_public, onboarding_completed_at)
     select $1, $2, r.id, 'Payvandlash ishlari', true, now() from public.regions r where r.slug = 'tashkent_city' returning id`,
    [USERS.workerB, `${TAG} Payvandchi`],
  );
  await sql("insert into public.worker_listing_phones (worker_id, phone) values ($1, '+998901110003')", [w!.id]);
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  await page.goto("/cabinet/elonlar");
  await streamed(page);
  const card = page.locator("[data-my-listing='worker']").filter({ hasText: `${TAG} Payvandchi` });
  await act(page, card, "O'chirish");
  await page.getByRole("dialog").getByRole("button", { name: "Ha, o'chirish" }).click();
  await expect.poll(async () => (await sql<{ d: string | null }>("select deleted_at d from public.worker_profiles where id = $1", [w!.id]))[0]!.d).not.toBeNull();

  // kanaldan kelgan mehmon: «Bog'lanish» havolasi (…#contact)
  await context.clearCookies();
  await asGuest(context);
  await page.goto(`/listing/${w!.id}?utm_source=telegram&utm_medium=kanal#contact`);
  const gone = page.locator("[data-gone-listing='worker']");
  await expect(page.getByRole("heading", { level: 1, name: "Bu e'lon endi faol emas" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Sahifa topilmadi" })).toHaveCount(0);
  await expect(gone.locator("[data-gone-more]")).toHaveText(/Boshqa ishchilarni ko'rish/);
  await expect(gone.locator("[data-gone-post]")).toHaveText(/Vakansiya joylash/);
  await gone.locator("[data-gone-more]").click();
  await expect(page).toHaveURL(/\/search\?mode=workers/);
});

test("dumaloq tugma surib qo'yilgan joyida turadi (qayta ochilganda ham); oddiy bosish — Telegram kanal", async ({ page, context }) => {
  await loginAs(context, USERS.workerA);
  await asMode(context, "worker");
  await page.goto("/cabinet");
  const fab = page.locator("[data-feedback-fab]");
  await expect(fab).toBeVisible();
  const b0 = (await fab.boundingBox())!;
  // barmoq bilan chapga-yuqoriga suriladi
  const cdp = await context.newCDPSession(page);
  const sx = b0.x + b0.width / 2, sy = b0.y + b0.height / 2;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: sx, y: sy }] });
  for (let i = 1; i <= 10; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: sx - 22 * i, y: sy - 30 * i }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  // qo'yilgach kattalashish (scale) yumshoq qaytadi — o'lcham joyiga kelgach o'lchanadi
  await expect.poll(async () => Math.round((await fab.boundingBox())!.width)).toBe(48);
  const b1 = (await fab.boundingBox())!;
  expect(b1.x).toBeLessThan(b0.x - 150);
  expect(b1.y).toBeLessThan(b0.y - 200);
  // surish oynani ochmaydi
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(fab).toBeVisible();
  await expect.poll(async () => Math.round((await fab.boundingBox())!.x)).toBe(Math.round(b1.x));
  expect(Math.abs((await fab.boundingBox())!.y - b1.y)).toBeLessThan(2);
  // yangi oyna — t.me (stendda tashqi tarmoq yo'q: ochilgan manzil yoziladi)
  await page.evaluate(() => {
    const w = window as unknown as { __opened: string[] };
    w.__opened = [];
    window.open = (u?: string | URL) => (w.__opened.push(String(u)), null);
  });
  await fab.click();
  expect(await page.evaluate(() => (window as unknown as { __opened: string[] }).__opened)).toEqual(["https://t.me/ish_topdim_uz"]);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
