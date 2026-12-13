import { expect, test, type Page } from "@playwright/test";
import { asGuest, asMode } from "../support";

/**
 * K · operator paneli uslubidagi harakat: sahifa yuklanayotganda yuqori panel va pastki menyu joyida qoladi (faqat kontent
 * o'rnida skelet), bosilgan bo'lim darhol faol. 2026-11 ("SAT MASTER" kabi tezlik): kontent javob kelishi bilan o'z joyida
 * ko'rinadi — "sakrash" (pastdan chiqish, transform) yo'q. 2026-12-04 (ega: "avtodrom12 dagidek silliq va tez"): brauzer ichidagi
 * o'tishda kontent 220 ms da yumshoq paydo bo'ladi (.route-in, faqat shaffoflik); birinchi ochilishda — animatsiyasiz.
 */

/**
 * Sahifa javobi (RSC) 900 ms kechiksin — oraliqdagi holat ko'rinadigan bo'lsin. Pastki menyu bo'limlari to'liq oldindan
 * yuklanadi (2026-12-04) va bosilganda keshdan bir zumda ochiladi — "sekin server" holatini ko'rish uchun bosishgacha
 * shu manzilning oldindan yuklanishi to'xtatiladi (`armed` — bosishdan oldin true qilinadi)
 */
async function slowNavigation(page: Page, path: string) {
  const state = { armed: false };
  await page.route(`**${path}*`, async (route) => {
    const h = route.request().headers();
    if (h["rsc"] && !state.armed) return route.abort();
    if (h["rsc"] && !h["next-router-prefetch"]) await new Promise((r) => setTimeout(r, 900));
    await route.continue();
  });
  return state;
}

test("sekin javobda ham: yuqori panel va menyu joyida, bosilgan bo'lim darhol faol, kontent o'rnida skelet", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "employer");
  // 2026-11-21: menyu — Qidiruv · E'lonlarim · Profil; sekin ochiladigan bo'lim — Profil (/cabinet)
  const slow = await slowNavigation(page, "/cabinet");
  await page.goto("/");
  // getByRole: oqimda kelayotgan (hali yashirin) sahifa nusxasi hisobga olinmaydi — faqat ko'rinib turgan <main>
  const main = page.getByRole("main");
  // birinchi ochilish: animatsiya yo'q
  await expect(main).not.toHaveClass(/page-(enter|swap)|route-in/);
  await page.waitForLoadState("networkidle");

  const nav = page.getByRole("navigation", { name: "Asosiy bo'limlar" }).last();
  slow.armed = true;
  await nav.getByRole("link", { name: "Profil" }).click();

  // javob hali kelmagan: kontent o'rnida skelet (bosilgan zahotigi qatlam yoki loading.tsx) — xuddi shu lahzada panel va menyu
  // ham joyida (bitta "surat": kutib turib, javob kelgandan keyingi holatni tekshirib qo'ymaslik uchun)
  const SKELETON = "main [aria-busy='true'], [data-nav-instant]";
  const skeleton = page.locator(SKELETON);
  await page.waitForSelector(SKELETON);
  const snap = await page.evaluate((sel) => ({
    skeleton: !!document.querySelector(sel),
    header: !!document.querySelector("header"),
    nav: !!document.querySelector("nav.fixed"),
    active: document.querySelector("nav.fixed a[aria-current='page']")?.textContent ?? null,
    mainClass: document.querySelector("main")?.className ?? "",
  }), SKELETON);
  expect(snap).toMatchObject({ skeleton: true, header: true, nav: true, active: "Profil" });
  expect(snap.mainClass).not.toMatch(/page-(enter|swap)/);

  // javob keldi: kontent skelet o'rnida, faqat yumshoq ochiladi (pastdan "sakrab" chiqmaydi)
  await expect(page.getByRole("heading", { level: 1, name: "Profil" })).toBeVisible();
  await expect(skeleton).toHaveCount(0);
  await expect(page.locator("main")).not.toHaveClass(/page-(enter|swap)/);
  await expect(page.locator("header")).toHaveCount(1);
  await expect(page.locator("nav.fixed")).toHaveCount(1);
});

test("o'tishda kontent yumshoq paydo bo'ladi (faqat shaffoflik, transform yo'q); birinchi ochilishda animatsiya yo'q; gidratsiya xatosiz", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  // birinchi ochilishda (server HTML'i + gidratsiya) animatsiya klassi server bilan bir xil — React xatosi yo'q
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/search?mode=jobs&any=1&region=all");
  await page.waitForLoadState("networkidle");
  expect(errors.filter((e) => /hydrat|#418|#423|#425/i.test(e))).toEqual([]);
  await expect(page.locator("main")).not.toHaveClass(/page-(enter|swap)|route-in/);
  // Profil (pastki menyu) — kontent bevosita, skeletsiz; bo'lim almashishi — yonga surilish (tab-motion.spec.ts), so'nish yo'q
  await page.getByRole("navigation", { name: "Asosiy bo'limlar" }).last().getByRole("link", { name: "Profil" }).click();
  await expect(page).toHaveURL(/\/cabinet$/);
  await expect(page.locator("main")).not.toHaveClass(/page-(enter|swap)|route-in/);
  // pastki menyudan tashqari havola (logotip → bosh sahifa) — kontent yumshoq paydo bo'ladi
  await page.waitForLoadState("networkidle");
  await page.locator("header a[data-bar-logo]").first().click();
  await expect(page).toHaveURL(/\/$/);
  const main = page.locator("main");
  await expect(main).not.toHaveClass(/page-(enter|swap)/);
  await expect(main).toHaveClass(/route-in/);
  // element darhol o'z joyida, ichidagi fixed panellar uchun "containing block" yaratmaydi; animatsiya — faqat shaffoflik
  expect(await main.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
  const animated = await main.evaluate((el) =>
    el.getAnimations().flatMap((a) => ((a.effect as KeyframeEffect | null)?.getKeyframes() ?? []).flatMap((k) => Object.keys(k))),
  );
  expect(animated.filter((p) => !["offset", "easing", "composite", "computedOffset", "opacity"].includes(p))).toEqual([]);
  await expect(main).toHaveCSS("opacity", "1");
});

test("silliq bosish (ega, 2026-12-02: \"hamma joyi yumshoq, silliq ishlasin\"): tugmalar va bosh sahifa plitalarida kichrayish, siljish va rang o'tish bilan", async ({ page, context }) => {
  await asGuest(context);
  await page.goto("/");
  const props = (sel: string) => page.locator(sel).first().evaluate((e) => getComputedStyle(e).transitionProperty);
  // `transition-colors` kabi utilita `press` ro'yxatini almashtirmaydi — kichrayish (scale) va siljish (translate) ham silliq
  for (const sel of ["main [data-guided-start='jobs']", "main form button[type='submit']"]) {
    const tp = await props(sel);
    for (const prop of ["scale", "translate", "background-color", "border-color", "box-shadow"]) expect(tp, `${sel}: ${prop}`).toContain(prop);
  }
});
