import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { USERS, asGuest, asMode, loginAs, sql, stack } from "../support";

/**
 * T · kirish oqimi (2.0): xush kelibsiz ekrani (til + rol, rasmlar bilan) → rolning bosh sahifasi (kirishsiz). Kirish —
 * kerak bo'lganda: rol → usul → kirish → (ism yoki rol noma'lum bo'lsa) bitta oyna → asosiy ekran. Anketa — faqat e'lon joylaganda (2026-12-01). Qaytgan foydalanuvchi, robot va
 * to'g'ridan-to'g'ri havola — oqimsiz. Stendda Telegram bot kaliti yo'q: kod yuborish/tekshirish javoblari kerak joyda test ichida beriladi, server
 * tekshiruvi esa haqiqiy endpoint'da alohida ko'rsatiladi.
 */

const host = new URL(stack.app).hostname;
const cookie = async (ctx: BrowserContext, name: string) => (await ctx.cookies()).find((c) => c.name === name)?.value;
const path = (page: Page) => new URL(page.url()).pathname;

const NEW_WORKER = "7e2e0000-0000-4000-8000-000000000071";
const NEW_EMPLOYER = "7e2e0000-0000-4000-8000-000000000072";

async function freshUser(id: string, phone: string, first: string, last: string) {
  await sql("delete from public.worker_profiles where profile_id = $1", [id]);
  await sql("delete from public.employer_profiles where profile_id = $1", [id]);
  // oldingi yugurishdan qolgan rol (profil yakunida beriladi) — yangi foydalanuvchida bo'lmaydi
  await sql("delete from public.user_roles where profile_id = $1", [id]);
  await sql(
    `insert into auth.users (id, phone, phone_confirmed_at, raw_user_meta_data) values ($1, $2, now(), jsonb_build_object('first_name', $3::text, 'last_name', $4::text))
     on conflict (id) do nothing`,
    [id, phone, first, last],
  );
  await sql("update public.profiles set active_role = null, first_name = $2, last_name = $3 where id = $1", [id, first, last]);
}

/** Oqim o'rtasida kirgan foydalanuvchi: xush kelibsiz ekrani o'tilgan, oqim boshlangan, rol hali yo'q */
async function loginMidFlow(ctx: BrowserContext, userId: string) {
  await ctx.clearCookies();
  await loginAs(ctx, userId);
  await ctx.addCookies([{ name: "ib_entry", value: "1", domain: host, path: "/" }]);
}

test.describe("kirish oqimi", () => {
  test("yangi foydalanuvchi: xush kelibsiz — rasmsiz, bosh ekrandagi kabi ingichka «Ishchi qidiryapman» / «Ish qidiryapman» (2026-11-27); bitta bosishda chat, kirish so'ralmaydi", async ({ page, context }) => {
    // ega (2026-11-20): "rasmlar yoqmayapti — savol bilan kirish kerak"
    await context.clearCookies();
    // 2026-11-21 (ega: "kirgan zahoti chat"): birinchi ochilishda ham bosh sahifa — chat; xush kelibsiz ekrani kirish oqimida
    // (kirgan, profili yo'q) va to'g'ridan-to'g'ri havola bilan ochiladi
    await page.goto("/");
    expect(path(page)).toBe("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sizga qanday ish kerak?");
    await page.goto("/start/til");
    await expect(page.getByRole("heading", { level: 1, name: "Assalomu alaykum!" })).toBeVisible();
    await expect(page.getByText("Xush kelibsiz! Ish yoki ishchi qidiryapsizmi?")).toBeVisible();
    // til — bir qator: bosilgan til darhol qo'llanadi ("Davom etish" yo'q)
    const langs = page.getByTestId("welcome-languages");
    for (const name of ["O'zbekcha", "Ўзбекча", "Русский", "English"]) await expect(langs.getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Davom etish" })).toHaveCount(0);
    await langs.getByText("Русский", { exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Здравствуйте!" })).toBeVisible();
    expect(await cookie(context, "ishuz_locale")).toBe("ru");
    await langs.getByText("O'zbekcha", { exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Assalomu alaykum!" })).toBeVisible();

    // rasm yo'q; ikkita ingichka tugma (44–64 px) — tepada «Ishchi qidiryapman», ostida «Ish qidiryapman» — va "Hisobingiz bormi? Kirish"
    await expect(page.locator("main img")).toHaveCount(0);
    await expect(page.locator("[data-role-choice]")).toHaveText(["Ishchi qidiryapman", "Ish qidiryapman"]);
    const worker = page.getByRole("button", { name: /^Ish qidiryapman/ });
    const employer = page.getByRole("button", { name: /^Ishchi qidiryapman/ });
    for (const b of [worker, employer]) {
      const h = (await b.boundingBox())!.height;
      expect(h).toBeGreaterThanOrEqual(44);
      expect(h).toBeLessThanOrEqual(64);
    }
    await expect(page.getByRole("link", { name: "Kirish", exact: true })).toHaveAttribute("href", "/auth");
    await expect(page.getByRole("link", { name: "Qanday ishlaydi?" })).toHaveCount(0);

    await worker.click();
    // kasb va hudud so'rovnomasi yo'q — rol tanlangach darhol asosiy ekran (chat)
    await page.waitForURL((u) => new URL(u).pathname === "/chat");
    // «Qidiruv» (2026-12-13): suhbat — yordamchining salomi va tanlovlar
    await expect(page.locator("[data-guided-welcome] [data-guided-ai='welcome']")).toContainText("Nima qidiryapsiz?");
    expect(await cookie(context, "ib_mode")).toBe("worker");
    expect(await cookie(context, "ib_intro")).toBe("1");
    // oqim tugadi: bosh sahifa endi oqimsiz ochiladi
    await page.goto("/");
    expect(path(page)).toBe("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "uz");
  });

  test("xush kelibsiz → «Ishchi qidiryapman» → asosiy ekran (chat); JS'siz ham ishlaydi (havola va forma tugmasi)", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    await asGuest(ctx);
    const page = await ctx.newPage();
    await page.goto("/start/til");
    await expect(page.getByRole("heading", { level: 1, name: "Assalomu alaykum!" })).toBeVisible();
    // JS'siz til — oddiy havola (?lang=)
    await page.getByTestId("welcome-languages").getByText("Русский", { exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Здравствуйте!" })).toBeVisible();
    await page.getByRole("button", { name: /^Ищу работника/ }).click();
    await page.waitForURL((u) => new URL(u).pathname === "/chat");
    const cookies = await ctx.cookies();
    expect(cookies.find((c) => c.name === "ib_mode")?.value).toBe("employer");
    expect(cookies.find((c) => c.name === "ishuz_locale")?.value).toBe("ru");
    expect(cookies.find((c) => c.name === "ib_intro")?.value).toBe("1");
    await ctx.close();
  });

  test("tanishtiruv (ixtiyoriy, to'g'ridan-to'g'ri havola): 3 qadam, Keyingi / Oldingi / nuqtalar / klaviatura; 'Boshlash' va 'O'tkazib yuborish' — xush kelibsiz ekraniga", async ({ page, context }) => {
    await context.clearCookies();
    await page.goto("/start/tanishtiruv?next=%2Fstart%2Ftil");
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toHaveText("Ish topish endi osonroq");
    await page.getByRole("link", { name: "Keyingi" }).click();
    await expect(h1).toHaveText("Ishchi topish bir joyda");
    await page.getByRole("link", { name: "Oldingi" }).first().click();
    await expect(h1).toHaveText("Ish topish endi osonroq");
    await page.keyboard.press("ArrowRight");
    await expect(h1).toHaveText("Ishchi topish bir joyda");
    await page.getByRole("link", { name: "3-qadam, jami 3" }).click();
    await expect(h1).toHaveText("Yordamchingiz har doim yoningizda");
    // oxirgi qadamda "O'tkazib yuborish" yo'q — "Boshlash"
    await expect(page.getByRole("button", { name: "O'tkazib yuborish" })).toHaveCount(0);
    await page.getByRole("button", { name: "Boshlash" }).click();
    await page.waitForURL("**/start/til");
    expect(await cookie(context, "ib_intro")).toBe("1");
    await expect(page.getByRole("heading", { level: 1, name: "Assalomu alaykum!" })).toBeVisible();
    // o'tkazib yuborish ham xush kelibsiz ekraniga
    await page.goto("/start/tanishtiruv?next=%2Fstart%2Ftil");
    await page.getByRole("button", { name: "O'tkazib yuborish" }).click();
    await page.waitForURL("**/start/til");
  });

  test("kirish — bitta oyna (2026-12-01): rol so'ralmaydi, faqat ishlaydigan usullar (Google bor, bot sozlanmagan — Telegram yo'q), telefon — havola", async ({ page, context }) => {
    await asGuest(context);
    await context.clearCookies({ name: "ib_mode" });
    await page.goto("/auth");
    expect(path(page)).toBe("/auth");
    // rol oynasi yo'q — darhol kirish usuli; tugmalarda faqat nomi, "kod va parolsiz" — bitta qatorda
    await expect(page.getByRole("heading", { name: "Ish yoki ishchi qidiryapsizmi?" })).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1, name: "Xush kelibsiz!" })).toBeVisible();
    await expect(page.getByText("Telegram yoki Google bilan bir bosishda — kod va parolsiz.")).toBeVisible();
    const methods = page.getByRole("navigation", { name: "Kirish usuli" });
    await expect(methods.getByRole("link")).toHaveCount(1);
    // Google orqali kirish (2026-11-26): stendda Supabase'da yoqilgan — tugma bor (google-login.spec.ts)
    await expect(methods.locator("[data-google-login]")).toHaveText("Google orqali kirish");
    await expect(page.getByRole("link", { name: "Kirmasdan e'lonlarni ko'rish" })).toHaveAttribute("href", "/");
    // rol tanlanmagan bo'lsa ham — to'g'ridan-to'g'ri raqam ekraniga (rol kirgandan keyin ism bilan birga so'raladi)
    await methods.getByRole("link", { name: "Telefon raqam orqali kirish" }).click();
    await page.waitForURL(/\/auth\/telefon\?next=%2Fstart$/);
    await expect(page.getByRole("heading", { level: 1, name: "Telefon raqamingizni kiriting" })).toBeVisible();
    // stendda SMS (soxta Eskiz) sozlangan — kod SMS yoki Telegram orqali
    await expect(page.getByText("Tasdiqlash kodini SMS yoki Telegram orqali yuboramiz. Parol kerak emas.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Orqaga" })).toHaveAttribute("href", "/auth?next=%2Fstart");
    // eski ?role=1 havolasi — o'sha oyna
    await page.goto("/auth?next=%2Fstart&role=1");
    await expect(page.getByRole("heading", { level: 1, name: "Xush kelibsiz!" })).toBeVisible();
  });

  test("admin panelga kirish: rol so'ralmaydi — kirish usulidan to'g'ridan-to'g'ri raqam ekraniga", async ({ page, context }) => {
    await asGuest(context);
    await context.clearCookies({ name: "ib_mode" });
    await page.goto("/admin");
    await page.waitForURL(/\/auth\?next=%2Fadmin$/);
    await expect(page.getByRole("link", { name: "Kirmasdan e'lonlarni ko'rish" })).toHaveCount(0);
    await page.getByRole("link", { name: /Telefon raqam orqali kirish/ }).click();
    await page.waitForURL(/\/auth\/telefon\?next=%2Fadmin$/);
    await expect(page.getByRole("heading", { level: 1, name: "Telefon raqamingizni kiriting" })).toBeVisible();
  });

  test("telefon va kod: format tekshiriladi, ikki marta yuborilmaydi; 6 katak, joylash bilan avtomatik tekshiriladi", async ({ page, context }) => {
    await asGuest(context);
    await asMode(context, "worker");
    let sends = 0;
    await page.route("**/api/auth/phone-code/send", async (r) => {
      sends++;
      await new Promise((ok) => setTimeout(ok, 300));
      await r.fulfill({ status: 200, json: { ok: true, ttl: 300 } });
    });
    const verifies: string[] = [];
    await page.route("**/api/auth/phone-code/verify", (r) => {
      verifies.push(r.request().postData() ?? "");
      return r.fulfill({ status: 400, json: { error: "invalid_code" } });
    });
    await page.goto("/auth/telefon");
    const phone = page.getByLabel("Telefon raqam");
    await expect(phone).toHaveValue("+998 ");
    await phone.pressSequentially("9012");
    await page.getByRole("button", { name: "Kod yuborish" }).click();
    await expect(page.getByText("Telefon raqam noto'g'ri")).toBeVisible();
    expect(sends).toBe(0);

    // foydalanuvchi maydonga bosadi: kursor qayerga bosilganidan qat'i nazar oxiriga o'tadi (prefiks oldiga raqam tushmaydi).
    // pressSequentially emas: Playwright fokusdan keyin kursorni majburan boshiga qo'yadi (haqiqiy brauzer bunday qilmaydi)
    await phone.click({ position: { x: 60, y: 20 } });
    await expect.poll(() => phone.evaluate((el: HTMLInputElement) => el.selectionStart === el.value.length)).toBe(true);
    await page.keyboard.type("34567");
    await expect(phone).toHaveValue("+998 90 123 45 67");
    await page.getByRole("button", { name: "Kod yuborish" }).dblclick();
    await expect(page.getByRole("heading", { level: 1, name: "Tasdiqlash kodini kiriting" })).toBeVisible();
    expect(sends).toBe(1);
    await expect(page.getByText(/Qayta yuborish: \d+ s/)).toBeVisible();
    await expect(page.getByText("Kod 5 daqiqa amal qiladi.")).toBeVisible();

    const code = page.getByLabel("6 xonali kod");
    await expect(code).toHaveAttribute("autocomplete", "one-time-code");
    // Telegram xabaridan nusxalangan matn — faqat raqamlar olinadi
    await code.fill("Kod: 123456");
    // 6 raqam — avtomatik tekshiriladi (bir marta), server javobi ko'rsatiladi
    await expect(page.getByRole("alert").filter({ hasText: "Kod noto'g'ri" })).toBeVisible();
    expect(verifies).toHaveLength(1);
    // til — SMS bilan yangi hisob ochilsa, interfeys tili shu bo'ladi
    expect(JSON.parse(verifies[0]!)).toEqual({ phone: "+998901234567", code: "123456", locale: "uz" });

    // raqamni o'zgartirish — raqam ekraniga qaytadi, yozilgani saqlangan
    await page.getByRole("button", { name: "Raqamni o'zgartirish" }).click();
    await expect(page.getByLabel("Telefon raqam")).toHaveValue("+998 90 123 45 67");
  });

  test("kod faqat serverda tekshiriladi: bot sozlanmagan — kod SMS bilan; noto'g'ri yoki faol kod yo'q — kirib bo'lmaydi", async ({ page, context }) => {
    await asGuest(context);
    await page.goto("/auth");
    const res = await page.evaluate(async () => {
      const post = (url: string, body: unknown) =>
        fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, body: await r.json() }));
      return {
        send: await post("/api/auth/phone-code/send", { phone: "+998901234569" }),
        verify: await post("/api/auth/phone-code/verify", { phone: "+998901234569", code: "000000" }),
      };
    });
    // stendda bot yo'q, SMS (soxta Eskiz) bor — kod SMS bilan ketadi (sms-login.spec.ts)
    expect(res.send).toEqual({ status: 200, body: { ok: true, ttl: 300, channel: "sms" } });
    expect(res.verify.status).toBe(400);
    expect(res.verify.body.error).toBe("invalid_code");
    const other = await page.evaluate(() =>
      fetch("/api/auth/phone-code/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone: "+998901234568", code: "000000" }) }).then((r) => r.json()),
    );
    expect(other.error).toBe("code_expired");
    // sessiya ochilmadi
    expect((await context.cookies()).some((c) => /^sb-.*-auth-token/.test(c.name))).toBe(false);
  });

  test("Telegram Mini App ichida: raqam va kod so'ralmaydi — avtomatik kiradi va oqim davom etadi", async ({ page, context }) => {
    await asGuest(context);
    await asMode(context, "worker");
    await page.addInitScript(() => {
      const noop = () => {};
      (window as unknown as { Telegram: unknown }).Telegram = {
        WebApp: {
          initData: "query_id=AAE&user=%7B%22id%22%3A42%2C%22first_name%22%3A%22Botir%22%7D&auth_date=1760000000&hash=test",
          initDataUnsafe: { user: { id: 42, first_name: "Botir" } },
          colorScheme: "light",
          themeParams: {},
          platform: "android",
          version: "7.10",
          ready: noop,
          expand: noop,
          close: noop,
          BackButton: { show: noop, hide: noop, onClick: noop, offClick: noop, isVisible: false },
          MainButton: { show: noop, hide: noop, setText: noop, onClick: noop, offClick: noop, showProgress: noop, hideProgress: noop, enable: noop, disable: noop },
          openTelegramLink: noop,
          openLink: noop,
        },
      };
    });
    const calls: string[] = [];
    await page.route("**/api/auth/telegram", async (route) => {
      calls.push(route.request().postData() ?? "");
      await loginAs(context, USERS.workerB);
      await route.fulfill({ status: 200, json: { ok: true } });
    });
    await page.goto("/auth/telefon?next=%2Fsaved");
    await page.waitForURL("**/saved");
    expect(calls).toHaveLength(1);
    await expect(page.getByLabel("Telefon raqam")).toHaveCount(0);
  });

  test("kirgandan keyin bitta oyna (ega, 2026-12-01): ism + rol, familiya va telefon yo'q, anketa yo'q → asosiy ekran (chat)", async ({ page, context }) => {
    await freshUser(NEW_WORKER, "+998901110071", "Sardor", "Karimov");
    await sql("update public.profile_contacts set phone = null, phone_verified_at = null where profile_id = $1", [NEW_WORKER]);
    await loginMidFlow(context, NEW_WORKER);
    // oqim boshlangan, rol hali yo'q — bosh sahifa yagona oynaga olib boradi (anketaga emas)
    await page.goto("/");
    await page.waitForURL("**/start/salom");
    await expect(page.getByRole("heading", { level: 1, name: "Xush kelibsiz!" })).toBeVisible();
    await expect(page.getByLabel("Ismingiz")).toHaveValue("Sardor");
    await expect(page.getByText("Familiya", { exact: false })).toHaveCount(0);
    await expect(page.locator("input[type=tel]")).toHaveCount(0);
    await expect(page.locator("[data-hello-phone-note]")).toHaveText("Telefon raqam faqat e'lon joylaganingizda so'raladi.");
    // ism o'zgartiriladi, rol tanlanadi — bitta "Davom etish"
    await page.getByLabel("Ismingiz").fill("Sardorbek");
    await page.locator("[data-hello-role='worker']").click();
    await page.locator("[data-hello-submit]").click();
    await page.waitForURL((u) => new URL(u).pathname === "/chat");
    const [p] = await sql<{ active_role: string; first_name: string }>("select active_role, first_name from public.profiles where id = $1", [NEW_WORKER]);
    expect(p).toEqual({ active_role: "worker", first_name: "Sardorbek" });
    // anketa ochilmagan: ishchi e'loni yaratilmagan, telefon so'ralmagan
    expect(await sql("select 1 from public.worker_profiles where profile_id = $1", [NEW_WORKER])).toHaveLength(0);
    expect(await cookie(context, "ib_entry")).toBeUndefined();
    // qayta ochilganda oqim ko'rsatilmaydi
    await page.goto("/");
    expect(path(page)).toBe("/");
    await page.goto("/start");
    await page.waitForURL((u) => new URL(u).pathname === "/chat");
  });

  test("ism va rol ma'lum bo'lsa — kirgandan keyin hech qanday oyna yo'q; ism yo'q bo'lsa — yozdiriladi", async ({ page, context }) => {
    await freshUser(NEW_EMPLOYER, "+998901110072", "Dilshod", "");
    await loginMidFlow(context, NEW_EMPLOYER);
    await asMode(context, "employer");
    await page.goto("/start");
    await page.waitForURL((u) => new URL(u).pathname === "/chat");
    await page.goto("/");
    expect(path(page)).toBe("/");

    // ism yo'q (masalan, Telegram'da ism ko'rsatilmagan) — o'sha oyna, bo'sh ism bilan o'tib bo'lmaydi
    await sql("update public.profiles set first_name = '' where id = $1", [NEW_EMPLOYER]);
    await page.goto("/start");
    await page.waitForURL("**/start/salom");
    await expect(page.locator("[data-hello-role='employer'] input")).toBeChecked();
    await page.locator("[data-hello-submit]").click();
    await expect(page).toHaveURL(/\/start\/salom/);
    await page.getByLabel("Ismingiz").fill("Dilshod");
    await page.locator("[data-hello-submit]").click();
    await page.waitForURL((u) => new URL(u).pathname === "/chat");
    expect((await sql<{ first_name: string }>("select first_name from public.profiles where id = $1", [NEW_EMPLOYER]))[0]!.first_name).toBe("Dilshod");
  });

  test("'tayyor' ekrani anketasiz ochilmaydi — asosiy ekranga", async ({ page, context }) => {
    await freshUser(NEW_WORKER, "+998901110071", "Sardor", "Karimov");
    await loginMidFlow(context, NEW_WORKER);
    await asMode(context, "worker");
    await page.goto("/start/tayyor");
    await page.waitForURL((u) => new URL(u).pathname === "/chat");
  });

  test("to'g'ridan-to'g'ri havola va robot: oqim majburlanmaydi", async ({ page, context, browser }) => {
    await context.clearCookies();
    await page.goto("/search?mode=jobs");
    expect(path(page)).toBe("/search");
    await page.goto("/help");
    expect(path(page)).toBe("/help");

    const bot = await browser.newContext({ baseURL: stack.app, userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" });
    const p = await bot.newPage();
    await p.goto("/");
    expect(path(p)).toBe("/");
    await expect(p.getByRole("heading", { level: 1 })).toHaveText("Sizga qanday ish kerak?");
    await bot.close();
  });

  test("kirgan foydalanuvchi kirish ekranlariga kirmaydi — kelgan joyiga", async ({ page, context }) => {
    await asGuest(context);
    await loginAs(context, USERS.workerB);
    await page.goto("/auth/telefon?next=%2Fsaved");
    await page.waitForURL("**/saved");
    await page.goto("/auth?next=https%3A%2F%2Fevil.uz");
    // begona manzil qabul qilinmaydi — Bosh sahifaga (2026-11-23 dan "/" kirganlarga ham Bosh sahifa)
    expect(path(page)).toBe("/");
  });

  for (const width of [320, 360, 390, 430]) {
    test(`${width}px: har bir kirish ekrani sig'adi, asosiy tugma ekranda, bosish maydonlari ≥ 44px`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: 700 });
      await asGuest(context);
      await asMode(context, "worker");
      const screens = ["/start/til", "/start/tanishtiruv", "/auth", "/start/rol", "/auth/telefon"];
      for (const url of screens) {
        await page.goto(url);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${url} gorizontal siljish`).toBeLessThanOrEqual(0);
        // asosiy tugma: forma tugmasi (rol kartalari ham), kirish usuli havolasi yoki xush kelibsiz ekranidagi "Kirish"
        const cta = page
          .locator("main, form")
          .getByRole("button")
          .or(page.getByRole("navigation", { name: "Kirish usuli" }).getByRole("link"))
          .or(page.locator("[data-welcome-actions] a"))
          .last();
        const box = await cta.boundingBox();
        expect(box, `${url} asosiy tugma`).not.toBeNull();
        expect(box!.y + box!.height, `${url} tugma ekranda`).toBeLessThanOrEqual(700 + 1);
        const small = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>("main a, main button, main label, form a, form button")]
            .filter((el) => el.offsetParent !== null && el.getBoundingClientRect().width > 0)
            .filter((el) => el.closest("p") === null && !(el instanceof HTMLLabelElement && el.htmlFor))
            .map((el) => ({ t: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30), h: Math.round(el.getBoundingClientRect().height) }))
            .filter((x) => x.h < 44),
        );
        expect(small, `${url} kichik bosish maydonlari`).toEqual([]);
      }
    });
  }
});

test.describe("admin: kirish ekranlari rasmlari", () => {
  test.beforeEach(async () => {
    await sql(
      `insert into public.admin_users (profile_id, role, permissions, is_active) values ($1, 'super_admin', '{}', true)
       on conflict (profile_id) do update set is_active = true, role = 'super_admin'`,
      [USERS.workerB],
    );
  });
  test.afterEach(async () => {
    await sql("delete from public.admin_users where profile_id = $1", [USERS.workerB]);
  });

  test("rasm yuklanadi (qayta kodlanadi, metama'lumotsiz), tanishtiruvda darhol ko'rinadi, audit yoziladi; olib tashlansa — o'rnatilgan tasvir", async ({ page, context, browser }) => {
    test.setTimeout(120_000);
    const sharp = (await import("sharp")).default;
    const fs = await import("node:fs");
    const nodePath = await import("node:path");
    await loginAs(context, USERS.workerB, "aal2");
    await page.goto("/admin/entry");
    await expect(page.getByRole("heading", { level: 1, name: "Kirish ekranlari" })).toBeVisible();
    const slot = page.getByTestId("entry-slot-intro_jobs");
    await expect(slot.getByText("O'rnatilgan tasvir", { exact: true })).toBeVisible();
    const photo = await sharp({ create: { width: 2400, height: 1800, channels: 3, background: { r: 30, g: 110, b: 210 } } })
      .jpeg()
      .withExif({ IFD0: { Artist: "Fotograf uy manzili" } })
      .toBuffer();
    await expect(async () => {
      const chooser = page.waitForEvent("filechooser", { timeout: 2000 }).catch(() => null);
      await slot.getByRole("button", { name: "Rasm yuklash" }).click();
      const c = await chooser;
      if (!c) throw new Error("fayl tanlash oynasi ochilmadi");
      await c.setFiles({ name: "intro.jpg", mimeType: "image/jpeg", buffer: photo });
    }).toPass({ timeout: 15_000 });
    const preview = slot.locator("img");
    await expect(preview).toHaveAttribute("src", /\/site-media\/entry\/v-[0-9a-f]{64}\.webp$/, { timeout: 15_000 });
    await expect(slot.getByText("O'rnatilgan tasvir", { exact: true })).toHaveCount(0);
    const file = (await preview.getAttribute("src"))!.split("/site-media/")[1]!;
    const meta = await sharp(fs.readFileSync(nodePath.join(__dirname, "../.stack/storage/site-media", file))).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
    expect(meta.width).toBe(1600);
    const [audit] = await sql<{ n: string }>("select count(*) as n from public.audit_logs where action = 'settings.update' and target_id = 'entry_media'");
    expect(Number(audit!.n)).toBeGreaterThan(0);

    // mehmon tanishtiruvda shu rasmni ko'radi
    const guest = await browser.newContext({ baseURL: stack.app });
    await asGuest(guest);
    const g = await guest.newPage();
    await g.goto("/start/tanishtiruv");
    await expect(g.locator("main, form").locator(`img[src$="${file.split("/").pop()}"]`)).toBeVisible();

    // olib tashlash — o'rnatilgan tasvirga qaytadi
    await slot.getByRole("button", { name: "O'rnatilgan tasvirga qaytish" }).click();
    await expect(slot.getByText("O'rnatilgan tasvir", { exact: true })).toBeVisible();
    await g.reload();
    await expect(g.locator(`img[src*="/site-media/entry/"]`)).toHaveCount(0);
    await guest.close();
  });

  test("bosh ekran foni: 2.0 — bosh sahifalarda fon surati yo'q, admin'da fon surati joylari ham yo'q (faqat mehmon sahifasining katta surati)", async ({ page, context, browser }) => {
    await loginAs(context, USERS.workerB, "aal2");
    await page.goto("/admin/entry");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const slot of ["hero_seeker", "hero_employer", "hero_guest"]) await expect(page.getByTestId(`entry-slot-${slot}`)).toHaveCount(0);
    await expect(page.getByTestId("entry-slot-home_photo")).toBeVisible();
    for (const mode of ["worker", "employer"] as const) {
      const c = await browser.newContext({ baseURL: stack.app, viewport: { width: 390, height: 844 } });
      await asGuest(c);
      await asMode(c, mode);
      const p = await c.newPage();
      await p.goto("/");
      // 2026-11-21: bosh sahifa — chat
      await expect(p.locator("main [data-start-chat]")).toBeVisible();
      await expect(p.locator("main .hero-surface")).toHaveCount(0);
      await expect(p.locator('main img[src*="/site-media/entry/"]')).toHaveCount(0);
      await c.close();
    }
  });

  test("2.0: bosh sahifalarda katta plitkalar ham, bo'limlar ro'yxati ham yo'q — admin'da ularning rasm joylari ham yo'q", async ({ page, context, browser }) => {
    await loginAs(context, USERS.workerB, "aal2");
    await page.goto("/admin/entry");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByTestId("entry-slot-intro_jobs")).toBeVisible();
    await expect(page.locator('[data-testid^="entry-slot-tile_"]')).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 2, name: "Bosh sahifa — katta plitkalar" })).toHaveCount(0);

    for (const mode of ["worker", "employer"] as const) {
      const guest = await browser.newContext({ baseURL: stack.app });
      await asMode(guest, mode);
      await asGuest(guest);
      const g = await guest.newPage();
      await g.goto("/");
      await expect(g.getByRole("region", { name: "Bo'limlar", exact: true })).toHaveCount(0);
      await expect(g.getByRole("navigation", { name: "Xizmatlar" })).toHaveCount(0);
      await expect(g.locator('main img[src*="/site-media/entry/"]')).toHaveCount(0);
      await guest.close();
    }
  });
});
