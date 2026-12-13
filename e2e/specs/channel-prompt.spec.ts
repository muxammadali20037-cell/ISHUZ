import { expect, test, type BrowserContext } from "@playwright/test";
import { USERS, asGuest, asMode, loginAs } from "../support";

/**
 * Ega (2026-11-18): "Telegram kanalga ulanish tugmasi chiqsin, bossa kanalga olib borsin"; 2026-12-10: "kanal so'rovi
 * ekranda suzib chiqsin — 1-chi kirganlarga":
 *  - birinchi tashrifda — kirishi bilan (~2.5 s); e'lon joylangach — darhol (shu sessiyada hali chiqmagan bo'lsa);
 *  - qaytib kelgan odamga (2-tashrifdan) ~20 s dan keyin, sessiyada bir marta; biror maydonga yozayotgan bo'lsa — kutadi;
 *  - "Keyinroq" — keyingi tashrifda yana; "Kanalga o'tish" — kanal ochiladi va 30 kun so'ralmaydi;
 *  - admin/kirish sahifalarida — chiqmaydi.
 */
async function withoutJoinedCookie(ctx: BrowserContext) {
  const keep = (await ctx.cookies()).filter((c) => c.name !== "ib_channel");
  await ctx.clearCookies();
  await ctx.addCookies(keep);
}

/** shu brauzerda avval N marta kirilgan (yangi sessiyada N+1 bo'ladi) */
async function visitedBefore(ctx: BrowserContext, n: number) {
  await ctx.addInitScript((v) => {
    try {
      if (!sessionStorage.getItem("ishuz:visit-counted") && !localStorage.getItem("ishuz:visits")) localStorage.setItem("ishuz:visits", String(v));
    } catch {
      /* */
    }
  }, n);
}

const RETURNING = 25_000;

test("kanal taklifi: birinchi tashrifda kirishi bilan chiqadi; «Keyinroq» — shu sessiyada (e'lon joylansa ham) qayta yo'q", async ({ page, context }) => {
  await loginAs(context, USERS.workerA);
  await asMode(context, "worker");
  await withoutJoinedCookie(context);
  await page.goto("/");
  const prompt = page.locator("[data-channel-prompt]");
  await expect(prompt).toBeVisible({ timeout: 10_000 });
  await expect(prompt.getByRole("heading")).toHaveText("Telegram kanalimizga qo'shiling");
  await expect(prompt).toContainText("Har kuni yangi ishlar va ishchilar — @ish_topdim_uz");
  await prompt.getByRole("button", { name: "Keyinroq" }).click();
  await expect(prompt).toHaveCount(0);
  // shu sessiyada — boshqa sahifada va e'lon joylanganda ham qayta chiqmaydi
  await page.goto("/jobs");
  await page.waitForTimeout(3500);
  await page.evaluate(() => window.dispatchEvent(new Event("ishuz:channel-moment")));
  await page.waitForTimeout(1500);
  await expect(prompt).toHaveCount(0);
});

test("kanal taklifi: oyna chiqmagan sessiyada e'lon joylansa — darhol chiqadi", async ({ page, context }) => {
  await loginAs(context, USERS.workerA);
  await asMode(context, "worker");
  await withoutJoinedCookie(context);
  await visitedBefore(context, 1);
  await page.goto("/");
  await page.waitForTimeout(4000);
  await expect(page.locator("[data-channel-prompt]")).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event("ishuz:channel-moment")));
  await expect(page.locator("[data-channel-prompt]")).toBeVisible({ timeout: 10_000 });
});

test("kanal taklifi: qaytib kelganda ~20 s dan keyin bir marta; «Kanalga o'tish» — kanal ochiladi va boshqa so'ralmaydi", async ({ page, context }) => {
  test.setTimeout(120_000);
  await loginAs(context, USERS.workerA);
  await asMode(context, "worker");
  await withoutJoinedCookie(context);
  await visitedBefore(context, 1);
  // kanal sahifasi — tashqi tarmoq yo'q: shu yerda javob beriladi
  await context.route("https://t.me/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>kanal</title>" }));

  await page.goto("/jobs");
  const prompt = page.locator("[data-channel-prompt]");
  await page.waitForTimeout(5000);
  await expect(prompt).toHaveCount(0);
  await expect(prompt).toBeVisible({ timeout: RETURNING });
  const [popup] = await Promise.all([page.waitForEvent("popup"), prompt.getByRole("button", { name: "Kanalga o'tish" }).click()]);
  await popup.waitForURL(/^https:\/\/t\.me\/ish_topdim_uz/);
  await popup.close();
  await expect(prompt).toHaveCount(0);
  expect((await context.cookies()).find((c) => c.name === "ib_channel")?.value).toBe("1");

  // keyingi kirish — so'ralmaydi
  const third = await context.newPage();
  await third.goto("/jobs");
  await third.waitForTimeout(RETURNING);
  await expect(third.locator("[data-channel-prompt]")).toHaveCount(0);
});

test("kanal taklifi: yozayotgan odamning ustiga chiqmaydi; kirish sahifasida — yo'q", async ({ page, context }) => {
  test.setTimeout(120_000);
  await asGuest(context);
  await withoutJoinedCookie(context);
  await visitedBefore(context, 3);
  await page.goto("/auth");
  await page.waitForTimeout(RETURNING);
  await expect(page.locator("[data-channel-prompt]")).toHaveCount(0);

  const fresh = await context.newPage();
  await fresh.goto("/chat");
  // «Qidiruv»: pastdagi yozish maydoni (2026-12-13 — bo'sh suhbatda ham shu; bosh ekran qatori "/" da)
  await fresh.locator("form[data-hydrated] #start-chat-text").click();
  await fresh.waitForTimeout(RETURNING);
  await expect(fresh.locator("[data-channel-prompt]")).toHaveCount(0);
  // yozishni bitirdi (maydondan chiqdi) — keyingi tekshiruvda chiqadi
  await fresh.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect(fresh.locator("[data-channel-prompt]")).toBeVisible({ timeout: 15_000 });
});
