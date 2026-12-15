import { expect, test, type Page } from "@playwright/test";
import { USERS, asGuest, asMode, loginAs, sql, stack } from "../support";

/**
 * Birinchi kirgandagi tanishtiruv (ega, 2026-11-19: "1-chi kirganlarga tugmalar vazifasini tushuntirsin, o'sha tilda"):
 * tugmalar navbat bilan yoritiladi, yonida nomi va vazifasi; har panel uchun bir marta; "Kerak emas" / "O'tkazib yuborish"
 * ham eslab qolinadi; ekranda yo'q tugma (mehmonda "Xabarlar", qo'ng'iroqcha) o'tkazib yuboriladi; ?tour=1 — qayta.
 * 2026-11-22 (ega: "tugmalar nima vazifani bajarishini — ovozi bilan"): hozirgi tugmalar (ikki katta tugma, yozish maydoni,
 * Qidiruv · E'lonlarim · Profil, yuqori panel); video-tushuntirish ochiq bo'lsa — u tugagach/yopilgach boshlanadi.
 */

const card = (page: Page) => page.locator("[data-tour-card]");

/** Hamma qadamni "Keyingi" bilan o'tadi; har qadamda yoritilgan joy haqiqatan o'sha tugma ustida ekanini tekshiradi */
async function walk(page: Page): Promise<string[]> {
  // yoritish halqasi bir tugmadan ikkinchisiga suriladi — o'lchashda harakat bo'lmasin
  await page.emulateMedia({ reducedMotion: "reduce" });
  const codes: string[] = [];
  for (let n = 0; n < 20; n++) {
    await expect(card(page)).toBeVisible();
    await page.waitForTimeout(150);
    const code = (await card(page).getAttribute("data-tour-card"))!;
    codes.push(code);
    const spot = page.locator("[data-tour-spot]");
    if (await spot.count()) {
      const target = (await spot.getAttribute("data-tour-spot"))!;
      const el = page.locator(`[data-tour="${target}"]`).filter({ visible: true }).first();
      // yoritish tugmani o'z ichiga oladi. Sahifa keyinroq siljishi mumkin (shrift, oqim bilan kelgan bo'lim) — halqa
      // ergashishi shart: qisqa vaqt ichida (2 s) to'liq ustiga tushadi
      await expect
        .poll(
          async () => {
            const [a, b] = [await spot.boundingBox(), await el.boundingBox()];
            if (!a || !b) return "yo'q";
            const miss = [a.x - (b.x + 1), a.y - (b.y + 1), b.x + b.width - 1 - (a.x + a.width), b.y + b.height - 1 - (a.y + a.height)].map((d) => Math.max(0, d));
            return Math.max(...miss) > 0 ? `chetda ${JSON.stringify({ a, b })}` : "ok";
          },
          { message: code, timeout: 2000 },
        )
        .toBe("ok");
      // karta ekranda to'liq
      const c = (await card(page).boundingBox())!;
      const vp = page.viewportSize()!;
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.y + c.height).toBeLessThanOrEqual(vp.height);
    }
    const next = card(page).locator("[data-tour-next]");
    const label = (await next.textContent())?.trim();
    await next.click();
    if (label === "Tayyor") break;
  }
  await expect(card(page)).toHaveCount(0);
  return codes;
}

const tourCookie = async (page: Page) => (await page.context().cookies()).find((c) => c.name === "ib_tour")?.value ?? "";

test("mehmon ish izlovchi: salom → pastki menyu → til, kirish → yakun; bir marta", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_tour" });
  await page.goto("/");
  await expect(card(page)).toHaveAttribute("data-tour-card", "B0");
  await expect(card(page)).toContainText("Tugmalar bilan tanishuv");
  await expect(card(page).getByRole("button", { name: "Kerak emas" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
  // o'zbekcha ovoz bor (ega yozdirgan): ovozni o'chirish tugmasi; "Boshlash"dan keyin navbatdagi qadam ovozi yuklanadi
  await expect(card(page).getByRole("button", { name: "Ovozni o'chirish" })).toBeVisible();
  const voice = page.waitForResponse((r) => r.url().endsWith("/tour/uz/B1.mp3"));
  const codes = await walk(page);
  expect([200, 206]).toContain((await voice).status());
  // ikki yo'nalish kartasi (2026-12-15: tepada och ko'k «Ish qidiryapman», ostida to'q ko'k «Menga ishchi kerak»), kartadagi
  // «E'lon berish» (avval — sariq tugma; izoh 2026-11-27 dan:
  // "E'lon berish"), qidiruv qatori, Qidiruv · E'lonlarim · Profil; mehmonda "Xabarlar" va qo'ng'iroqcha yo'q
  expect(codes).toEqual(["B0", "B1", "B2", "B6", "B3", "B4", "B5", "B7", "U2", "U3", "U6"]);
  expect(await tourCookie(page)).toContain("w");
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(card(page)).toHaveCount(0);
});

test("mehmon ish beruvchi: «Kerak emas» — eslab qolinadi; ?tour=1 — qayta; kompyuterda «E'lon berish» ham", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "employer");
  await context.clearCookies({ name: "ib_tour" });
  await page.goto("/");
  await expect(card(page)).toHaveAttribute("data-tour-card", "B0");
  await card(page).getByRole("button", { name: "Kerak emas" }).click();
  await expect(card(page)).toHaveCount(0);
  expect(await tourCookie(page)).toBe("e");
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(card(page)).toHaveCount(0);

  await page.goto("/?tour=1");
  const codes = await walk(page);
  expect(codes).toEqual(["B0", "B1", "B2", "B6", "B3", "B4", "B5", "B7", "U2", "U3", "U6"]);
  // kompyuterda: "E'lon berish" tugmasi yuqori panelda — u ham tushuntiriladi
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto("/chat?tour=1");
  expect(await walk(page)).toContain("B6");
});

test("kirgan ish beruvchi: rol tanlash va «Kirish» yo'q — xabarlar va qo'ng'iroqcha bor; Escape — o'tkazib yuboradi", async ({ page, context }) => {
  await sql(
    `insert into public.employer_profiles (profile_id, employer_type, display_name, onboarding_completed_at)
     values ($1, 'person', 'Dilnoza opa', now()) on conflict (profile_id) do update set onboarding_completed_at = now()`,
    [USERS.employer],
  );
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await context.clearCookies({ name: "ib_tour" });
  // kirgan foydalanuvchi: "/" — Bosh sahifa (2026-11-23); tanishtiruv shu asosiy ekranda
  await page.goto("/");
  await expect(card(page)).toHaveAttribute("data-tour-card", "B0");
  await card(page).locator("[data-tour-next]").click();
  // ikkinchi qadam — tepadagi och ko'k «Ish qidiryapman» kartasi (2026-12-15)
  await expect(card(page)).toHaveAttribute("data-tour-card", "B1");
  await card(page).getByRole("button", { name: "Orqaga" }).waitFor();
  await page.keyboard.press("Escape");
  await expect(card(page)).toHaveCount(0);
  expect(await tourCookie(page)).toBe("e");

  await page.goto("/chat?tour=1");
  const codes = await walk(page);
  expect(codes).toEqual(["B0", "B1", "B2", "B6", "B3", "B4", "B5", "B7", "U4", "U2", "U5", "U6"]);
});

test("rus tilida — matnlar ruscha", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_tour" });
  await context.addCookies([{ name: "ishuz_locale", value: "ru", domain: new URL(stack.app).hostname, path: "/" }]);
  await page.goto("/");
  await expect(card(page)).toContainText("Знакомство с кнопками");
  // ruscha ovoz hali yo'q — tugma ham, so'rov ham yo'q
  await expect(card(page).getByRole("button", { name: /звук/ })).toHaveCount(0);
  await card(page).getByRole("button", { name: "Начать" }).click();
  // birinchi — tepadagi «Ищу работу» kartasi (2026-12-15), keyin «Мне нужен работник»
  await expect(card(page)).toContainText("Ищу работу");
  await card(page).locator("[data-tour-next]").click();
  await expect(card(page)).toContainText("Мне нужен работник");
});

test("video-tushuntirish ko'rilmagan bo'lsa ham tanishuv kutmaydi (2026-12-14); videoda «Ovozsiz» tanlansa — tanishuv ham jim", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_tour" });
  await context.clearCookies({ name: "ib_intro_v" });
  await page.goto("/");
  // video yig'ilgan va hali ko'rilmagan — tanishuv baribir kirishi bilan boshlanadi (ega: "kirishi bilan tugmalar bilan
  // tanishtirsin"; avval video ko'rilmaguncha kutardi va yangi odamga umuman chiqmay qolgan edi)
  await expect(page.locator("[data-intro-pending]")).toBeAttached();
  await expect(card(page)).toHaveAttribute("data-tour-card", "B0", { timeout: 5000 });
  await card(page).getByRole("button", { name: "Kerak emas" }).click();
  await expect(card(page)).toHaveCount(0);
  // videoni ko'rib, "Ovozsiz"ni tanlagan odam — tanishuv (yordamdan qayta ochilganda) ham jim
  await page.locator("[data-intro-open]").click();
  const intro = page.locator("[data-intro]");
  await expect(intro).toHaveAttribute("data-intro-phase", "ask");
  await intro.locator("[data-intro-sound='off']").click();
  await expect(intro).toHaveAttribute("data-intro-phase", "playing");
  await intro.locator("[data-intro-close]").click();
  await page.goto("/?tour=1");
  await expect(card(page)).toHaveAttribute("data-tour-card", "B0");
  await expect(card(page).getByRole("button", { name: "Ovozni yoqish" })).toBeVisible();
  await card(page).locator("[data-tour-next]").click();
  await expect(card(page)).toHaveAttribute("data-tour-card", "B1");
  await expect(page.locator("[data-tour-spot='start-jobs']")).toBeVisible();
});

test("chatda (ish boshlangan) tanishuv o'zi chiqmaydi — savolni yopmaydi; bosh sahifada chiqadi (2026-11-30)", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_tour" });
  await page.goto("/chat");
  await page.waitForTimeout(2000);
  await expect(card(page)).toHaveCount(0);
  await page.goto("/");
  await expect(card(page)).toHaveAttribute("data-tour-card", "B0");
});
