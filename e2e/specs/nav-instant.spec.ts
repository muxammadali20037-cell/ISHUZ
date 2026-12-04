import { expect, test } from "@playwright/test";
import { USERS, asMode, loginAs } from "../support";

/**
 * Ega (2026-11-16): "tugma bosilgach keyingi oynaga o'tishi sekin — tepada ko'k chiziq kutib turadi". Endi bosilgan zahoti
 * kontent o'rnida yangi sahifa skeleti, pastki menyuda bosilgan bo'lim darhol belgilanadi; server javobi kelgach — sahifa.
 * Sekin server (sovuq funksiya) taqlidi: oldindan yuklash o'chiriladi, navigatsiya javobi 1.5 s kechiktiriladi.
 */
test("sekin serverda ham: bosilgan zahoti yangi ekran skeleti va faol bo'lim; javob kelgach — haqiqiy sahifa", async ({ page, context }) => {
  // 2026-11-21: menyu — Qidiruv · E'lonlarim · Profil (ikkala rejimda bir xil)
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  // oldindan yuklash sahifa ochilishidan boshlab o'chiq (aks holda bosishgacha yuklanib ulgurib, o'tish shundoq ham oniy bo'ladi).
  // Pastki menyu bo'limlari to'liq oldindan yuklanadi (2026-12-04) — bunday so'rovda "next-router-prefetch" sarlavhasi yo'q,
  // shuning uchun bosishgacha barcha RSC so'rovlari to'xtatiladi, bosilgandan keyingisi — 1.5 s kechikadi
  let clicked = false;
  await page.route("**/*", async (route) => {
    const h = route.request().headers();
    if (h["rsc"] === "1" && (h["next-router-prefetch"] || !clicked)) return route.abort();
    if (h["rsc"] === "1") await new Promise((r) => setTimeout(r, 1500));
    return route.continue();
  });
  await page.goto("/cabinet");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  // sahifa ishga tushgach bosiladi (sarlavha serverdan keladi; skriptlar yuklanmasdan bosish — oddiy to'liq o'tish, bu test u haqda emas)
  await page.waitForLoadState("networkidle");
  const nav = page.locator("nav.bottom-nav");
  const t0 = Date.now();
  clicked = true;
  await nav.getByRole("link", { name: "E'lonlarim" }).click();
  // eski sahifa ustida kutmaydi: 0.4 s ichida skelet va faol bo'lim (manzil hali o'zgarmagan)
  await expect(page.locator("[data-nav-instant]")).toBeVisible({ timeout: 400 });
  await expect(nav.getByRole("link", { name: "E'lonlarim" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Qidiruv" })).not.toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Profil" })).not.toHaveAttribute("aria-current", "page");
  expect(Date.now() - t0).toBeLessThan(1200);
  expect(new URL(page.url()).pathname).toBe("/cabinet");
  // javob keldi — haqiqiy sahifa, qatlam yo'q
  await page.waitForURL(/\/cabinet\/elonlar$/);
  await expect(page.locator("[data-nav-instant]")).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "E'lonlarim" })).toHaveAttribute("aria-current", "page");
});

test("sahifa bo'lmagan havola (API, fayl) va havola ichidagi tugma — qatlam chiqmaydi", async ({ page, context }) => {
  await loginAs(context, USERS.workerA);
  await asMode(context, "worker");
  await page.goto("/cabinet");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.route("**/api/health", (route) => route.fulfill({ status: 204, body: "" }));
  await page.evaluate(() => {
    const a = document.createElement("a");
    a.href = "/api/health"; a.textContent = "api"; a.id = "zz-api"; a.style.cssText = "position:fixed;top:200px;left:20px;z-index:99;padding:20px;background:#fff";
    const b = document.createElement("a");
    b.href = "/saved"; b.id = "zz-card"; b.style.cssText = "position:fixed;top:300px;left:20px;z-index:99;padding:20px;background:#fff";
    const btn = document.createElement("button"); btn.type = "button"; btn.textContent = "ichki"; btn.addEventListener("click", (e) => e.preventDefault());
    b.appendChild(btn);
    document.body.append(a, b);
  });
  await page.locator("#zz-card button").click();
  await page.waitForTimeout(400);
  await expect(page.locator("[data-nav-instant]")).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe("/cabinet");
});

/**
 * Ega (2026-12-04): "avtodrom12 dagidek silliq va tez". Pastki menyu bo'limi oldindan to'liq yuklangan — bosilganda server
 * kutilmaydi; yangi sahifa kontenti yumshoq paydo bo'ladi (.route-in, faqat shaffoflik). Birinchi ochilishda animatsiya yo'q.
 */
test("menyu bo'limi oldindan yuklangan: bosilganda server kutilmaydi, kontent yumshoq paydo bo'ladi", async ({ page, context }) => {
  await loginAs(context, USERS.workerA);
  await asMode(context, "worker");
  await page.goto("/cabinet");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  // birinchi ochilish — server HTML darhol, animatsiyasiz
  await expect(page.locator("main.route-in")).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  // oldindan yuklash tugagan: endi E'lonlarim uchun server so'rovi bo'lmasligi kerak
  const navRequests: string[] = [];
  page.on("request", (r) => {
    const h = r.headers();
    const u = new URL(r.url());
    u.searchParams.delete("_rsc");
    // faqat bo'limning o'zi (ichidagi filtr havolalari ?holat=… — o'sha sahifaning oldindan yuklanishi, hisobga olinmaydi)
    if (h["rsc"] === "1" && u.pathname === "/cabinet/elonlar" && !u.search) navRequests.push(r.url());
  });
  await page.locator("nav.bottom-nav").getByRole("link", { name: "E'lonlarim" }).click();
  await page.waitForURL(/\/cabinet\/elonlar$/);
  await expect(page.locator("main.route-in")).toHaveCount(1);
  expect(navRequests, "bo'lim keshdan ochiladi").toEqual([]);
  // animatsiya faqat shaffoflik: transform yo'q (ichidagi fixed panellar siljimaydi), oxirida to'liq ko'rinadi
  const anim = await page.locator("main.route-in").evaluate((el) => {
    const a = el.getAnimations()[0];
    const kf = (a?.effect as KeyframeEffect | undefined)?.getKeyframes() ?? [];
    return { props: kf.flatMap((k) => Object.keys(k).filter((p) => !["offset", "easing", "composite", "computedOffset"].includes(p))), getComputedStyleTransform: getComputedStyle(el).transform };
  });
  expect(anim.props.every((p) => p === "opacity")).toBe(true);
  expect(anim.getComputedStyleTransform).toBe("none");
  await expect(page.locator("main.route-in")).toHaveCSS("opacity", "1");
});

test("kamroq harakat tanlanganda: o'tishda animatsiya yo'q", async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await loginAs(context, USERS.workerA);
  await asMode(context, "worker");
  await page.goto("/cabinet");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.locator("nav.bottom-nav").getByRole("link", { name: "E'lonlarim" }).click();
  await page.waitForURL(/\/cabinet\/elonlar$/);
  await expect(page.locator("main.route-in")).toHaveCSS("animation-name", "none");
});
