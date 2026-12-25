import { expect, test, type Page } from "@playwright/test";
import { asGuest, asMode, chatSend, skipPostPersonal } from "../support";

/**
 * Ega (2026-12-25, telefondan): «yozdimku qanday ish qidirayotganimni — «E'lon joylash» bossam yana so'rayapti; tushunmayapti».
 * Qidiruvda tushunilgan kasb va joy bilan e'lon boshlanadi (qayta so'ralmaydi); telefondan keyin — jinsi, yosh, maosh.
 */
test.use({ serviceWorkers: "block" });

const lastAi = (page: Page) => page.locator("[data-guided-ai]").last();
const settled = (page: Page) => expect(page.locator("[data-guided-ai='thinking'], [data-guided-ai='searching']")).toHaveCount(0, { timeout: 20_000 });

test("topilmadi → «E'lon joylash»: qidiruvdagi kasb va viloyat bilan — kasb qayta so'ralmaydi", async ({ page, context }) => {
  test.setTimeout(90_000);
  await asGuest(context);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_place" });
  await page.goto("/");
  await chatSend(page, "Andijonda biznes analitik ishi kerak");
  await settled(page);
  const res = lastAi(page);
  await expect(res).toHaveAttribute("data-guided-ai", /^(none|results)$/);
  await expect(res.locator("[data-guided-summary]")).toContainText("Biznes analitik");
  await page.locator("#start-chat-text").blur();
  await res.locator("[data-quick-post='worker'], [data-guided-post-link='worker']").first().click();
  await settled(page);
  // kasb va viloyat ma'lum — mehmondan faqat ism (avval «Qanday ish qilasiz?» qayta so'ralardi)
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-name");
  await expect(page.locator("[data-guided-ai='post-profession']")).toHaveCount(0);
  await chatSend(page, "Muxammadali");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-phone");
  await chatSend(page, "90 123 45 67");
  await settled(page);
  await skipPostPersonal(page);
  const card = lastAi(page).locator("[data-post-card]");
  await expect(card).toContainText("Biznes analitik");
  await expect(card).toContainText("Andijon");
});
