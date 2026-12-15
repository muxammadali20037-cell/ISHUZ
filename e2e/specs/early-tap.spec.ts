import { expect, test, type Page } from "@playwright/test";
import { asGuest } from "../support";

/**
 * Sahifa jonlanguncha bosilgan tugma (2026-12-15, ega: «ilova qotyapti — odamlar chiqib ketmasin»; early-boot.ts).
 * Birinchi ochilishda sahifa ko'rinadi, lekin JS hali yuklanmagan — tugma bosilsa hech narsa bo'lmasdi. Endi bosish eslab
 * qolinadi (tugma «bosildi» ko'rinishida), JS kelgach o'sha tugma o'zi bajariladi. Havolalarga tegilmaydi (ular JS'siz ishlaydi).
 * JS yuklanishi testda ushlab turiladi: sahifa «jonlanmagan» holat aniq yasaladi.
 */
async function holdScripts(page: Page): Promise<() => void> {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route(/\/_next\/static\/.*\.js(\?.*)?$/, async (route) => {
    await gate;
    await route.continue();
  });
  return release;
}
const hydrated = (page: Page) => page.evaluate(() => Object.keys(document.documentElement).some((k) => k.startsWith("__reactProps")));

test("jonlanguncha bosilgan «Ish qidiryapman» — eslab qolinadi va JS kelgach bajariladi (rol almashadi, ro'yxat ochiladi)", async ({ page, context }) => {
  await asGuest(context);
  const release = await holdScripts(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const card = page.locator("main [data-guided-start='jobs']");
  await card.waitFor();
  expect(await hydrated(page), "sahifa hali jonlanmagan").toBe(false);
  await card.click();
  // bosish qabul qilindi — tugma «kutyapti» ko'rinishida
  await expect(card).toHaveAttribute("data-early-tap", "");
  await page.waitForTimeout(400);
  expect(await hydrated(page)).toBe(false);

  release();
  // JS keldi — o'sha bosish bajarildi: ish izlovchi paneli va vakansiyalar ro'yxati (bitta bosishda)
  await expect(page.locator("[data-role-splash='worker']")).toContainText("Siz ish izlovchi paneliga o'tdingiz");
  await page.waitForURL((u) => u.pathname === "/search" && u.searchParams.get("mode") === "jobs");
  await expect.poll(async () => (await context.cookies()).find((c) => c.name === "ib_mode")?.value).toBe("worker");
});

test("jonlanguncha havola (pastki menyu) — o'zi ishlaydi, ushlanmaydi; jonlangach bosishlar odatdagidek", async ({ page, context }) => {
  await asGuest(context);
  const release = await holdScripts(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const tab = page.locator("[data-app-tabs] [data-tab='chat']");
  await tab.waitFor();
  expect(await hydrated(page)).toBe(false);
  await tab.click();
  await page.waitForURL(/\/chat/, { waitUntil: "commit" });
  release();
  await expect.poll(() => hydrated(page)).toBe(true);
  // jonlangan sahifada bosish ushlanmaydi va belgi qo'yilmaydi
  await page.goto("/");
  await page.locator("form[data-home-search][data-hydrated]").waitFor();
  await page.locator("main [data-guided-start='workers']").click();
  await expect(page.locator("[data-early-tap]")).toHaveCount(0);
  await expect(page.locator("[data-role-splash='employer']")).toContainText("Siz ish beruvchi paneliga o'tdingiz");
  await page.waitForURL((u) => u.pathname === "/search" && u.searchParams.get("mode") === "workers");
});

test("haqiqiy telefon o'lchovi: sahifa jonlanish vaqti va qotishlar yoziladi; /api/e «perf» va «js_error»ni qabul qiladi", async ({ page, context }) => {
  await asGuest(context);
  await page.goto("/");
  await page.locator("form[data-home-search][data-hydrated]").waitFor();
  const p = await page.evaluate(() => (window as unknown as { __ibp: { hyd: number; tap: number; wt: number } }).__ibp);
  expect(p.hyd).toBeGreaterThan(0);
  expect(p.tap).toBe(0);
  const perf = await page.request.post("/api/e", { data: { name: "perf", props: { p: "home", lcp: 900, inp: 80, wt: 120, lt: 300, hyd: 1500, tap: 0, d: "4g.4.8.web" } } });
  expect(perf.status()).toBe(204);
  const err = await page.request.post("/api/e", { data: { name: "js_error", props: { p: "chat", n: 1, m: "TypeError:_x_is_undefined" } } });
  expect(err.status()).toBe(204);
});
