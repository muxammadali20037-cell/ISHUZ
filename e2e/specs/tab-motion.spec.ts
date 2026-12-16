import { expect, test, type Page } from "@playwright/test";
import { USERS, asMode, loginAs } from "../support";

/*
 * Ega (2026-12-16): "pastdagi tugmalar… o'tganda unga-bunga aylanayapti, harakatlanyapti… juda qotyapti". Bo'limlar orasida
 * o'tish endi harakatsiz va darhol: View Transitions (kontent surilishi, ko'k belgining kengayishi) va barmoq bilan surib
 * bo'lim almashtirish olib tashlandi (avval: 2026-12-13 — YouTube videosidagidek surilish).
 */
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

/** document.startViewTransition chaqiruvlari soni (sahifa ochilishidan oldin o'rnatiladi) */
async function countTransitions(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __vt: number };
    w.__vt = 0;
    const orig = document.startViewTransition?.bind(document);
    if (!orig) return;
    document.startViewTransition = ((arg: Parameters<typeof orig>[0]) => {
      w.__vt++;
      return orig(arg);
    }) as typeof document.startViewTransition;
  });
}
const vt = (page: Page) => page.evaluate(() => (window as unknown as { __vt: number }).__vt);

/** Haqiqiy barmoq surishi (CDP touch): x1 → x2, y o'zgarmaydi */
async function swipe(page: Page, x1: number, x2: number, y = 420) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x1, y }] });
  const steps = 8;
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x1 + ((x2 - x1) * i) / steps, y }] });
    await page.waitForTimeout(12);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

test.beforeEach(async ({ context }) => {
  await loginAs(context, USERS.workerA);
  await asMode(context, "worker");
});

test("pastki menyu: bo'lim darhol almashadi — surilish va aylanish animatsiyasi yo'q", async ({ page }) => {
  await countTransitions(page);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const nav = page.locator("nav.bottom-nav");
  await expect(nav).toHaveCSS("view-transition-name", "none");
  await expect(page.locator("header").first()).toHaveCSS("view-transition-name", "none");

  for (const [tab, url] of [["chat", /\/chat$/], ["my-listings", /\/cabinet\/elonlar$/], ["profile", /\/cabinet$/], ["home", /\/$/]] as const) {
    await nav.locator(`[data-tab='${tab}']`).click();
    await expect(page).toHaveURL(url);
    const active = nav.locator(`[data-tab='${tab}']`);
    await expect(active).toHaveAttribute("aria-current", "page");
    // faol belgi — harakatsiz (kengayish animatsiyasi yo'q)
    await expect(active.locator("span").first()).toHaveCSS("animation-name", "none");
  }
  expect(await vt(page), "brauzer ekranni rasmga olib, surib almashtirmaydi").toBe(0);
  await expect(page.locator("main")).toHaveCSS("transform", "none");
});

test("barmoq bilan chapga/o'ngga surish — bo'lim almashmaydi, sahifa joyida qoladi", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await swipe(page, 330, 60);
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("main")).toHaveCSS("transform", "none");
  await page.goto("/chat");
  await page.waitForLoadState("networkidle");
  await swipe(page, 60, 330);
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/chat$/);
});

/**
 * Ega (2026-12-13): "sayt yumshoq va tezroq ishlashi kerak". Bo'limlar keshi 60 s; bir sahifada uzoq o'tirib keyin bo'lim
 * bosilsa server kutilardi. Foydalanuvchi faol bo'lsa — eskirgan bo'limlar qayta yuklanadi (tab-motion.ts useKeepTabsWarm);
 * yangi bo'lsa — ortiqcha so'rov yo'q.
 */
test("bo'limlar keshi yangi saqlanadi: 70 s o'tib, sahifa aylantirilgach bosilgan bo'lim serverni kutmaydi", async ({ page }) => {
  await page.clock.install();
  const rsc: { url: string; prefetch: boolean }[] = [];
  page.on("request", (r) => {
    const h = r.headers();
    if (h["rsc"]) rsc.push({ url: new URL(r.url()).pathname, prefetch: !!(h["next-router-prefetch"] || h["next-router-segment-prefetch"]) });
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
  // kesh yangi — faollik ortiqcha so'rov yubormaydi
  rsc.length = 0;
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(1200);
  expect(rsc.filter((r) => ["/chat", "/cabinet", "/cabinet/elonlar"].includes(r.url))).toEqual([]);
  // 70 s o'qib o'tirdi — kesh eskirdi; aylantirish → bo'limlar qayta yuklanadi
  await page.clock.fastForward("01:10");
  await page.mouse.wheel(0, -300);
  await expect.poll(() => rsc.filter((r) => r.prefetch && r.url === "/cabinet").length).toBeGreaterThan(0);
  await page.waitForLoadState("networkidle");
  rsc.length = 0;
  await page.locator("nav.bottom-nav [data-tab='profile']").click();
  await expect(page).toHaveURL(/\/cabinet$/);
  expect(rsc.filter((r) => !r.prefetch && r.url === "/cabinet"), "bo'lim keshdan ochiladi").toEqual([]);
});

