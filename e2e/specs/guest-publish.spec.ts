import { expect, test, type Page } from "@playwright/test";
import { asGuest, asMode, chatSend, gatewayUrl, pickProfession, pickWholeRegion, next, formReady, skipPostPersonal, sql } from "../support";

/**
 * Kirmasdan e'lon joylash (ega, 2026-12-25: «kirish so'ralganda ko'p odam tashlab chiqib ketyapti — kirmasdan joylay versin;
 * joylangach «E'loningiz joylandi», Telegram kanalimiz, Telegram botimiz chiqsin»). Mehmon «Joylash»ni bossa e'lon mehmon
 * hisobi nomidan joylanadi (brauzerda faqat httpOnly kalit — ib_gp). Keyin shu brauzerda kirsa — e'lon o'z hisobiga o'tadi
 * (0115 claim_guest_listings), mehmon hisobi o'chadi. Stendda bot yo'q — «Telegram botimiz» tugmasi chiqmaydi, kanal — bor.
 */

test.use({ serviceWorkers: "block" });

const PHONE = "+998935551299";
const lastAi = (page: Page) => page.locator("[data-guided-ai]").last();
const settled = (page: Page) => expect(page.locator("[data-guided-ai='thinking'], [data-guided-ai='searching']")).toHaveCount(0, { timeout: 20_000 });

async function guestIds(): Promise<string[]> {
  return (await sql<{ id: string }>("select id from auth.users where email like 'guest\\_%@guest.ishuz.local'")).map((r) => r.id);
}

const GUESTS = "select id from auth.users where email like 'guest\\_%@guest.ishuz.local'";

async function cleanup() {
  // mehmon vakansiyalari va kompaniyalari (foydalanuvchi o'chirilsa — egasiz qolib, qidiruv testlariga ta'sir qiladi)
  await sql(`delete from public.vacancies where owner_profile_id in (${GUESTS}) or company_id in (select id from public.companies where created_by in (${GUESTS}))`);
  await sql(`delete from public.companies where created_by in (${GUESTS})`);
  await sql("delete from auth.users where email like 'guest\\_%@guest.ishuz.local'");
  await sql("delete from auth.users where id in (select profile_id from public.profile_contacts where phone = $1)", [PHONE]);
  await sql("delete from public.login_codes where phone = $1", [PHONE]);
  await sql("delete from public.guest_post_handoffs");
  await sql("delete from public.rate_limits where key like 'guest_owner:%' or key like 'guest_publish:%' or key like 'otp:%' or key like 'sms:%' or key like 'quick_post_ip:%'");
  await sql("delete from public.security_restrictions where reason_code like 'otp%' or scope in ('phone', 'ip')");
}

test.beforeEach(cleanup);
test.afterAll(cleanup);

test("mehmon chatda: «Joylash» — kirmasdan joylanadi, «Telegram kanalimiz»; keyin SMS bilan kirsa — e'lon o'z hisobiga o'tadi", async ({ page, context }) => {
  test.setTimeout(120_000);
  await asGuest(context);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_place" });
  await page.goto("/");

  await chatSend(page, "Men oshpazman, o'zim haqimda e'lon bermoqchiman");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-region");
  await page.locator("[data-post-region]", { hasText: "Samarqand" }).click();
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-name");
  await chatSend(page, "Botir");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-phone");
  await chatSend(page, "+998 90 123 45 67");
  await settled(page);
  await skipPostPersonal(page);

  const preview = lastAi(page);
  await expect(preview).toHaveAttribute("data-guided-ai", "post-preview");
  // mehmon: asosiy «Joylash», ostida «Telegram bot orqali joylash» va kichik «Hisobingiz bormi? Kirib joylang»
  await expect(preview.locator("[data-post-publish]")).toHaveText("Joylash");
  await expect(preview.locator("[data-post-via-bot]")).toHaveText("Telegram bot orqali joylash");
  await expect(preview.locator("[data-guest-publish]")).toContainText("Hisobingiz bormi? Kirib joylang");

  await preview.locator("[data-post-publish]").click();
  const done = page.locator("[data-guided-ai='post-done']");
  await expect(done).toContainText("Tabriklaymiz! E'loningiz joylandi", { timeout: 30_000 });
  // kirish so'ralmadi
  await expect(page).not.toHaveURL(/\/auth/);
  // «Mening e'lonlarim» o'rniga — kirsa e'lon hisobiga o'tishi; kanal tugmasi (stendda bot yo'q — bot tugmasi ham yo'q)
  await expect(done.locator("[data-telegram-link='channel']")).toHaveText("Telegram kanalimiz");
  await expect(done.locator("[data-telegram-link='channel']")).toHaveAttribute("href", "https://t.me/ish_topdim_uz");
  await expect(done.locator("[data-telegram-link='bot']")).toHaveCount(0);
  await expect(done.getByRole("link", { name: "Mening e'lonlarim" })).toHaveCount(0);
  await expect(done.locator("[data-guest-manage]")).toContainText("E'lonni keyin o'zgartirish yoki o'chirish uchun hisobingizga kiring");

  // e'lon — mehmon hisobida (bitta), brauzerda — faqat httpOnly kalit, sessiya yo'q
  const guests = await guestIds();
  expect(guests).toHaveLength(1);
  const listings = await sql<{ id: string; name: string | null }>(
    "select w.id, p.first_name as name from public.worker_profiles w join public.profiles p on p.id = w.profile_id where w.profile_id = $1",
    [guests[0]],
  );
  expect(listings).toHaveLength(1);
  expect(listings[0]!.name).toBe("Botir");
  const cookie = (await context.cookies()).find((c) => c.name === "ib_gp");
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.value).toMatch(new RegExp(`^${guests[0]}\\.[A-Za-z0-9_-]{43}$`));
  expect((await context.cookies()).some((c) => c.name.startsWith("sb-"))).toBe(false);
  // e'lonning ochiq sahifasi ishlaydi
  await done.getByRole("link", { name: "E'lonimni ko'rish" }).click();
  await expect(page).toHaveURL(new RegExp(`/listing/${listings[0]!.id}`));
  await expect(page.getByText("Oshpaz").first()).toBeVisible();

  // keyin shu brauzerda SMS bilan kiradi → e'lon o'z hisobiga, mehmon hisobi o'chadi
  await page.goto("/auth/telefon?next=%2Fcabinet%2Felonlar");
  await page.locator("#phone").fill("93 555 12 99");
  await page.getByRole("button", { name: "Kod yuborish" }).click();
  await expect(page.getByText("Kod +998 93 555 12 99 raqamiga SMS orqali yuborildi")).toBeVisible();
  const sms = (await (await fetch(`${gatewayUrl}/eskiz/__e2e/sms?phone=998935551299`)).json()) as { last: { message: string } | null };
  const code = /kirish kodi: (\d{6})\./.exec(sms.last?.message ?? "")?.[1];
  await page.getByLabel("6 xonali kod").fill(code!);
  await expect(page).not.toHaveURL(/\/auth\//, { timeout: 20_000 });

  const [owner] = await sql<{ id: string }>("select profile_id as id from public.profile_contacts where phone = $1", [PHONE]);
  expect(owner?.id).toBeTruthy();
  const moved = await sql<{ id: string; primary: boolean }>("select id, is_primary as primary from public.worker_profiles where profile_id = $1", [owner!.id]);
  expect(moved).toEqual([{ id: listings[0]!.id, primary: true }]);
  // yangi hisobda ism bo'sh edi — e'londagi ism
  const [prof] = await sql<{ first_name: string }>("select first_name from public.profiles where id = $1", [owner!.id]);
  expect(prof!.first_name).toBe("Botir");
  expect(await guestIds()).toHaveLength(0);
  expect((await context.cookies()).some((c) => c.name === "ib_gp")).toBe(false);
  // «E'lonlarim»da — o'sha e'lon
  await page.goto("/cabinet/elonlar");
  await expect(page.getByText("Oshpaz").first()).toBeVisible();
});

test("mehmon vakansiya formasida: «E'lonni joylash» — kirmasdan; natija ekranida kanal tugmasi; ikkinchi e'lon — o'sha mehmon hisobi", async ({ page, context }) => {
  test.setTimeout(120_000);
  await asGuest(context);
  await asMode(context, "employer");
  const post = async (profession: string, desc: string) => {
    await page.goto("/post/vacancy?step=1");
    await formReady(page);
    await pickProfession(page, profession, profession);
    await next(page);
    await pickWholeRegion(page);
    await next(page);
    await page.getByRole("radio", { name: "O'zim uchun" }).click();
    await page.locator("#org").fill("Dilnoza opa");
    await page.locator("#phone").fill("90 111 00 07");
    await page.locator("#desc").fill(desc);
    await page.locator("#salary-from").fill("4000000");
    await next(page);
    await expect(page.locator("[data-post-via-bot]")).toBeVisible();
    await expect(page.locator("[data-post-login-link]")).toHaveText("Kirib joylang");
    await page.getByRole("button", { name: /^E'lonni joylash/ }).click();
    await expect(page.locator("[data-publish-result], [role=status]").first()).toBeVisible({ timeout: 30_000 });
    await expect(page).not.toHaveURL(/\/auth/);
  };
  await post("Buxgalter", "Kichik do'konga buxgalter kerak, haftasiga 5 kun, tushlik bepul");
  // birinchi vakansiya — ish beruvchi tekshiruvi (haqiqiy holat); kabinet tugmasi o'rniga — kirish havolasi va kanal
  await expect(page.locator("[data-telegram-link='channel']")).toBeVisible();
  await expect(page.locator("[data-guest-manage]")).toBeVisible();
  await expect(page.locator("main").getByRole("link", { name: "Profil", exact: true })).toHaveCount(0);
  const guests = await guestIds();
  expect(guests).toHaveLength(1);
  const rows = await sql<{ n: number }>("select count(*)::int as n from public.vacancies where owner_profile_id = $1", [guests[0]]);
  expect(rows[0]!.n).toBe(1);

  // boshqa kasb (bir xil nom va joy — takroriy e'lon deb rad etiladi)
  await post("Oshpaz", "Oilaviy oshxonaga oshpaz kerak, ertalabdan kechgacha, ovqat bepul");
  expect(await guestIds()).toEqual(guests);
  const again = await sql<{ n: number }>("select count(*)::int as n from public.vacancies where owner_profile_id = $1", [guests[0]]);
  expect(again[0]!.n).toBe(2);
});
