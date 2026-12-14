import { expect, test, type BrowserContext } from "@playwright/test";
import { asMode, stack } from "../support";

/**
 * Ega (2026-12-14): "e'lon berish bosilsa bosh menyuga olib borsin, keyin odam kirishi bilan tugmalar bilan
 * tanishtirsin, keyin kanalga qo'shilish so'rovi chiqsin". Kanal postidagi «📝 E'lon berish» — bosh sahifa (yangi postlar);
 * eski postlardagi havola (/post/worker, /post/vacancy + kanal belgisi) ham bosh sahifaga qaytadi. Yangi odamga: tugmalar
 * bilan tanishuv, u tugagach — kanal taklifi (ustma-ust emas).
 */
const host = new URL(stack.app).hostname;
const UTM = "utm_source=telegram&utm_medium=kanal";

/** butunlay yangi odam: faqat til (Telegram ichidagi brauzer — cookie'siz) */
async function freshVisitor(ctx: BrowserContext) {
  await ctx.clearCookies();
  await ctx.addCookies([{ name: "ishuz_locale", value: "uz", domain: host, path: "/" }]);
}

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test("kanal postidagi «E'lon berish» (eski havola) → bosh sahifa → tugmalar bilan tanishuv → keyin kanal taklifi", async ({ page, context }) => {
  await freshVisitor(context);
  await page.goto(`/post/worker?${UTM}`);
  await expect(page).toHaveURL(`${stack.app}/?${UTM}`);
  const card = page.locator("[data-tour-card]");
  const prompt = page.locator("[data-channel-prompt]");
  await expect(card).toHaveAttribute("data-tour-card", "B0", { timeout: 6000 });
  await expect(card).toContainText("Tugmalar bilan tanishuv");
  // tanishuv ochiq turganda kanal oynasi chiqmaydi (avval 2.5 s da ustiga chiqardi)
  await page.waitForTimeout(4000);
  await expect(prompt).toHaveCount(0);
  // tanishuvni oxirigacha o'tadi
  await page.emulateMedia({ reducedMotion: "reduce" });
  await card.getByRole("button", { name: "Boshlash" }).click();
  for (let i = 0; i < 20 && (await card.count()); i++) {
    const next = card.locator("[data-tour-next]");
    const label = (await next.textContent())?.trim();
    await next.click();
    if (label === "Tayyor") break;
  }
  await expect(card).toHaveCount(0);
  await expect(prompt).toBeVisible({ timeout: 5000 });
  await expect(prompt.getByRole("heading")).toHaveText("Telegram kanalimizga qo'shiling");
});

test("tanishuvni «Kerak emas» bilan o'tkazib yuborsa ham — keyin kanal taklifi; ish beruvchi posti havolasi ham bosh sahifaga", async ({ page, context }) => {
  await freshVisitor(context);
  await asMode(context, "employer");
  await page.goto(`/post/vacancy?${UTM}`);
  await expect(page).toHaveURL(`${stack.app}/?${UTM}`);
  const card = page.locator("[data-tour-card]");
  await expect(card).toHaveAttribute("data-tour-card", "B0", { timeout: 6000 });
  await card.getByRole("button", { name: "Kerak emas" }).click();
  await expect(card).toHaveCount(0);
  await expect(page.locator("[data-channel-prompt]")).toBeVisible({ timeout: 5000 });
});

test("saytning o'zidan (kanal belgisisiz) — e'lon shakli avvalgidek ochiladi", async ({ page, context }) => {
  await freshVisitor(context);
  await asMode(context, "worker");
  await page.goto("/post/worker");
  await expect(page).toHaveURL(`${stack.app}/post/worker`);
});
