import { expect, test } from "@playwright/test";
import { USERS, asGuest, asMode, loginAs, pickProfession } from "../support";

/**
 * «Ish qidiryapman» ↔ «Xizmatlar» (ega, 2026-12-24: «oddiy ish kerak deb e'lon joylaydi-ku; xizmat joylamoqchi bo'lsa —
 * avtomat xizmatga o'tib ketsin: men santexnikman — xizmat bo'lib joylansin; ikkalasini bir-biri bilan bog'la»):
 *  - «Ish qidiryapman»da usta kasbi (Santexnik) tanlansa — darhol xizmat e'loniga, bo'lim oldindan tanlangan;
 *  - u yerda tushuntirish va «Yo'q, men ishga kirmoqchiman» — qaytadi, kasb saqlangan, qayta o'tkazilmaydi;
 *  - ishga kiradigan kasb (Buxgalter) — o'tkazilmaydi;
 *  - xizmat e'lonida «ish kerak» deb yozsa — «Ish qidiryapman»ga yo'l ko'rsatiladi.
 */

test("mehmon: Santexnik tanlansa — xizmat e'loniga (kirishdan keyin ham o'sha yerga)", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await page.goto("/post/worker");
  await pickProfession(page, "Santexnik", "Santexnik");
  await expect(page).toHaveURL(/\/auth\?next=/);
  const next = new URL(page.url()).searchParams.get("next");
  expect(next).toBe("/ustalar/elon?k=plumber&from=worker");
});

test("usta kasbi → xizmat e'loni (tushuntirish bilan); «ishga kirmoqchiman» — qaytadi va qayta o'tkazmaydi", async ({ page, context }) => {
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  // «yana bitta e'lon» — o'z e'loni bor foydalanuvchi ham (asosiy e'lonni tahrirlayotgan — o'tkazilmaydi)
  await page.goto("/post/worker?new=1");
  await pickProfession(page, "Santexnik", "Santexnik");
  await expect(page).toHaveURL(/\/ustalar\/elon\?k=plumber&from=worker&w=new$/);
  const note = page.locator("[data-master-from-worker]");
  await expect(note).toContainText("Siz usta ekansiz");
  // bo'lim oldindan tanlangan — santexnik xizmatlari tugma bo'lib
  await expect(page.locator("[data-master-hint]")).toContainText("Santexnik");
  await expect(page.locator("[data-master-choice]").first()).toBeVisible();
  // pastki «Ish qidiryapsizmi?» havolasi takrorlanmaydi (tushuntirishda bor)
  await expect(page.locator("[data-master-job-link]")).toHaveCount(0);

  await note.getByRole("link", { name: "Yo'q, men ishga kirmoqchiman" }).click();
  await expect(page).toHaveURL(/\/post\/worker\?new=1&keep=1$/);
  // kasb saqlangan — joy savoli ochiq; qayta tanlasa ham shu yerda qoladi
  await expect(page.locator("[data-worker-place]")).toBeVisible();
  await pickProfession(page, "Santexnik", "Santexnik");
  await page.waitForTimeout(800);
  await expect(page).toHaveURL(/\/post\/worker\?new=1&keep=1$/);
});

test("ishga kiradigan kasb (Buxgalter) — «Ish qidiryapman»da qoladi", async ({ page, context }) => {
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  await page.goto("/post/worker?new=1");
  await pickProfession(page, "Buxgalter", "Buxgalter");
  await expect(page.locator("[data-worker-place]")).toBeVisible();
  await expect(page).toHaveURL(/\/post\/worker/);
  expect(new URL(page.url()).pathname).toBe("/post/worker");
});

test("xizmat e'lonida «ish kerak» — «Ish qidiryapman»ga yo'l", async ({ page, context }) => {
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  await page.goto("/ustalar/elon");
  await expect(page.locator("[data-master-job-link]")).toContainText("Ish qidiryapsizmi?");
  await page.locator("[data-master-type]").fill("qorovul ish kerak");
  const hint = page.locator("[data-master-job-hint]");
  await expect(hint).toContainText("Ishga kirmoqchimisiz?");
  await expect(page.locator("[data-master-job-link]")).toHaveCount(0);
  await hint.getByRole("link").click();
  await expect(page).toHaveURL(/\/post\/worker\?keep=1$/);
});
