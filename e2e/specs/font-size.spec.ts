import { expect, test } from "@playwright/test";
import { USERS, asGuest, asMode, loginAs, stack } from "../support";

/**
 * Harflar kattaligi (ega namunasi, 2026-12-19: «7 yoshdan 70 yoshgacha tushunsin» — keksalar uchun katta harflar):
 * «Men» sahifasida Kichik · Oddiy · Katta · Juda katta. Bosilishi bilan butun sayt kattalashadi (qayta yuklanmaydi), tanlov
 * shu qurilmada eslab qolinadi (cookie) — keyingi sahifalar birinchi chizishdanoq o'sha kattalikda.
 */
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

const rootPx = (page: import("@playwright/test").Page) => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));

test("mehmon: «Men» → «Juda katta» — darhol kattalashadi, keyingi sahifada ham; «Oddiy» — qaytadi", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await page.goto("/cabinet");
  const picker = page.locator("[data-cabinet-font-size]");
  await expect(picker.getByRole("heading", { name: "Harflar kattaligi" })).toBeVisible();
  const radios = picker.getByRole("radio");
  await expect(radios).toHaveText(["AaKichik", "AaOddiy", "AaKatta", "AaJuda katta"]);
  await expect(picker.getByRole("radio", { name: /Oddiy/ })).toHaveAttribute("aria-checked", "true");
  const base = await rootPx(page);

  await picker.getByRole("radio", { name: /Juda katta/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-fs", "xl");
  expect(await rootPx(page)).toBeCloseTo(base * 1.25, 1);
  const cookie = (await context.cookies(stack.app)).find((c) => c.name === "ib_fs");
  expect(cookie?.value).toBe("xl");

  // bosh sahifa — server birinchi chizishdayoq katta harflar bilan; pastki menyu nomlari sig'adi, sahifa yonga siljimaydi
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-fs", "xl");
  expect(await rootPx(page)).toBeCloseTo(base * 1.25, 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  const tabs = page.locator("nav.bottom-nav a");
  for (const a of await tabs.all()) {
    const fits = await a.evaluate((el) => el.scrollHeight <= el.clientHeight + 1);
    expect(fits).toBe(true);
  }

  // qaytarish
  await page.goto("/cabinet");
  await page.locator("[data-cabinet-font-size]").getByRole("radio", { name: /Oddiy/ }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-fs", /.+/);
  expect(await rootPx(page)).toBeCloseTo(base, 1);
});

test("kirgan foydalanuvchi: sozlamalarda ham «Harflar kattaligi»", async ({ page, context }) => {
  await loginAs(context, USERS.workerA);
  await asMode(context, "worker");
  await page.goto("/settings");
  const card = page.locator("#harflar");
  await expect(card).toContainText("Harflar kattaligi");
  await card.getByRole("radio", { name: "Katta", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-fs", "l");
  await page.reload();
  await expect(page.locator("#harflar").getByRole("radio", { name: "Katta", exact: true })).toHaveAttribute("aria-checked", "true");
});
