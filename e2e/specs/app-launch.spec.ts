import { expect, test } from "@playwright/test";
import { USERS, asMode, loginAs, stack } from "../support";

/**
 * Android ilova (TWA) ochilishi (ega, 2026-12-12: "boshida kirishda shu oyna [logotip] turmasin, srazi kirsin"):
 * "/?app=android" — kirish tekshiruvi va ma'lumotlarsiz darhol yengil kadr (ilova ekrani shu zahoti yo'qoladi), keyin "/".
 */
test("ilova ochilishi: /?app=android — darhol yengil sahifa, ilova belgisi, keyin bosh sahifa (orqaga bilan qaytilmaydi)", async ({ page, context, request }) => {
  // server javobi: kichik HTML, kesh yo'q, ilova belgisi cookie'da
  const res = await request.get(`${stack.app}/?app=android&utm_source=play`, { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("no-store");
  expect(res.headers()["set-cookie"]).toContain("ib_app=android");
  const body = await res.text();
  expect(body.length).toBeLessThan(3000);
  expect(body).toContain('var to="/?utm_source=play"');

  // brauzerda: o'zi bosh sahifaga o'tadi, ilova belgisi qoladi
  await loginAs(context, USERS.workerA);
  await asMode(context, "worker");
  await page.goto("/about");
  await page.goto("/?app=android");
  await page.waitForURL((u) => new URL(u).pathname === "/" && !new URL(u).searchParams.has("app"));
  await expect(page.locator("form[data-home-search]")).toBeVisible({ timeout: 20_000 });
  expect((await context.cookies()).find((c) => c.name === "ib_app")?.value).toBe("android");
  // "orqaga" — yengil sahifaga emas, oldingi sahifaga
  await page.goBack();
  await expect(page).toHaveURL(/\/about$/);
});
