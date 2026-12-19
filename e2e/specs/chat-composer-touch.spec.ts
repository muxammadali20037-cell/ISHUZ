import { expect, test } from "@playwright/test";
import { asGuest, asMode } from "../support";

/**
 * Ega (2026-12-12): "yuborish tugmasini 2 marta bosyapman — Claude'dagidek 1 marta bossa ketsin". Telefonda (sensorli ekran)
 * yozish maydoni fokusda turganda tugma bosilsa, fokus yo'qolib pastki menyu qaytib chiqardi va yozish qutisi sakrardi —
 * birinchi bosish yo'qolardi. Endi: bir bosishda ketadi, keyin klaviatura yopiladi (javob va tugmalar to'liq ko'rinadi).
 */
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test("telefon: kasbni yozib, yuborish tugmasini BIR marta bosish — yuboriladi; ustida ikkinchi qidiruv maydoni yo'q", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await page.goto("/chat?start=jobs&from=home");
  const prof = page.locator("[data-guided-ai='ask-profession']").last();
  // tayyor kasblar ro'yxati yo'q (2026-12-19) — «yozing yoki ayting» ko'rsatmasi
  await expect(prof.locator("[data-guided-type-or-say]")).toBeVisible();
  // tepadagi (ro'yxat ichidagi) qidiruv olib tashlandi — faqat pastdagi yozish maydoni
  await expect(prof.locator("[data-choice-search]")).toHaveCount(0);
  await expect(page.locator("input[type='search'], textarea")).toHaveCount(1);

  expect(await page.evaluate(() => matchMedia("(hover: none) and (pointer: coarse)").matches)).toBe(true);
  const box = page.locator("#start-chat-text");
  await box.tap();
  await box.fill("buxgalter");
  await expect(box).toBeFocused();
  const send = page.locator(".chat-composer button[type='submit']");
  // fokus qachon yo'qoladi: tugma bosilganda emas, yuborilgandan keyin (aks holda telefonda klaviatura yopilib, quti sakraydi)
  await page.evaluate(() => {
    const w = window as unknown as { __order: string[] };
    w.__order = [];
    document.querySelector("#start-chat-text")!.addEventListener("blur", () => w.__order.push("blur"));
    document.querySelector(".chat-composer form")!.addEventListener("submit", () => w.__order.push("submit"), { capture: true });
  });
  await send.tap();
  // bitta bosish — xabar ketdi
  await expect(page.locator("[data-ai-you]").last()).toContainText("buxgalter");
  await expect(box).toHaveValue("");
  // bosish paytida fokus maydonda qoldi (quti sakramaydi), yuborilgach klaviatura yopildi
  await expect(box).not.toBeFocused();
  expect(await page.evaluate(() => (window as unknown as { __order: string[] }).__order)).toEqual(["submit", "blur"]);
  await expect(page.locator("[data-guided-ai='ask-place']").last()).toBeVisible();
});
