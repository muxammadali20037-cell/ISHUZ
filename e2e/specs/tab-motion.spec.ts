import { expect, test, type Page } from "@playwright/test";
import { USERS, asMode, loginAs } from "../support";

/*
 * Ega (2026-12-13, YouTube videosi): "pastdagi menyularga o'tish ham xuddi shunaqa silliq bo'lsin". Pastki menyu bo'limlari
 * orasida kontent yonga suriladi (View Transitions), barmoq bilan surish qo'shni bo'limga o'tkazadi.
 */
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

/** document.startViewTransition chaqiruvlari soni (sahifa ochilishidan oldin o'rnatiladi) */
async function countTransitions(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __vt: number; __vtAborted: string[] };
    w.__vt = 0;
    w.__vtAborted = [];
    const orig = document.startViewTransition?.bind(document);
    if (!orig) return;
    document.startViewTransition = ((arg: Parameters<typeof orig>[0]) => {
      w.__vt++;
      const t = orig(arg);
      // animatsiya bekor bo'lsa (masalan, "Viewport size changed") — sahifa almashadi, lekin surilish ko'rinmaydi
      t.ready.catch((e: unknown) => w.__vtAborted.push(String(e)));
      return t;
    }) as typeof document.startViewTransition;
  });
}
const vt = (page: Page) => page.evaluate(() => (window as unknown as { __vt: number }).__vt);
const aborted = (page: Page) => page.evaluate(() => (window as unknown as { __vtAborted: string[] }).__vtAborted);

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

test("pastki menyu: bo'limga o'tish surilish animatsiyasi bilan; bo'limdan tashqari havola — animatsiyasiz", async ({ page }) => {
  await countTransitions(page);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const nav = page.locator("nav.bottom-nav");
  await expect(nav).toHaveCSS("view-transition-name", "app-tabs");
  await expect(page.locator("header").first()).toHaveCSS("view-transition-name", "app-top");

  await nav.locator("[data-tab='chat']").click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(nav.locator("[data-tab='chat']")).toHaveAttribute("aria-current", "page");
  expect(await vt(page)).toBe(1);
  // faol bo'lim belgisi — bitta (eski bo'limdan surilib kelgan)
  await expect(nav.locator("[style*='tab-pill']")).toHaveCount(1);

  await nav.locator("[data-tab='home']").click();
  await expect(page).toHaveURL(/\/$/);
  expect(await vt(page)).toBe(2);
  // o'sha bo'limning o'zi qayta bosilsa — animatsiya yo'q
  await nav.locator("[data-tab='home']").click();
  await page.waitForTimeout(300);
  expect(await vt(page)).toBe(2);
  expect(await aborted(page)).toEqual([]);
});

test("barmoq bilan surish: chapga — keyingi bo'lim, o'ngga — oldingisi; chetda va yozish maydonida — o'tmaydi", async ({ page }) => {
  await countTransitions(page);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  // birinchi bo'limda o'ngga surish — joyida qoladi ("rezina")
  await swipe(page, 120, 330);
  await page.waitForTimeout(400);
  await expect(page).toHaveURL(/\/$/);

  await swipe(page, 330, 60);
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.locator("form[data-hydrated] #start-chat-text")).toBeVisible();

  // yozish maydoni ustida surish — matn bilan ishlash, bo'lim almashmaydi
  const box = await page.locator("#start-chat-text").boundingBox();
  await swipe(page, box!.x + box!.width - 30, box!.x + 30, box!.y + box!.height / 2);
  await page.waitForTimeout(400);
  await expect(page).toHaveURL(/\/chat$/);

  await swipe(page, 60, 330);
  await expect(page).toHaveURL(/\/$/);
  // kontent surilgan holatda qolib ketmaydi
  await expect(page.locator("main")).toHaveCSS("transform", "none");
  // ikkala surish ham animatsiya bilan (o'ngga surishda kontent ekrandan chiqib, animatsiyani bekor qilmagan)
  expect(await vt(page)).toBe(2);
  expect(await aborted(page)).toEqual([]);
});

test("qisqa harakat — bo'lim almashmaydi, sahifa joyiga qaytadi", async ({ page }) => {
  await page.goto("/chat");
  await page.waitForLoadState("networkidle");
  // (ekran chetidan surish — brauzer/Android'ning o'z "orqaga" imosi: kod uni ushlamaydi, bu yerda sinalmaydi)
  await swipe(page, 200, 170);
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.locator("main")).toHaveCSS("transform", "none");
});

/**
 * Ega (2026-12-14): "pastdagi tugmalar bir-biriga o'tish juda qattiq o'tyapti". Sahifa endi butun ekran bo'ylab surilmaydi:
 * ozgina (48 px) siljib so'nadi, yangisi shu tomondan paydo bo'ladi (globals.css, "shared axis").
 */
test("o'tish yumshoq: sahifa ozgina siljiydi va so'nib almashadi, butun ekran bo'ylab surilmaydi", async ({ page }) => {
  type Anim = { pseudo: string; name: string; duration: number; delay: number; translate: number[]; opacity: number[] };
  await page.addInitScript(() => {
    const w = window as unknown as { __anims: Anim[] | null };
    w.__anims = null;
    const orig = document.startViewTransition?.bind(document);
    if (!orig) return;
    document.startViewTransition = ((arg: Parameters<typeof orig>[0]) => {
      const t = orig(arg);
      void t.ready.then(() => {
        w.__anims = document
          .getAnimations()
          .filter((a) => String((a.effect as KeyframeEffect | null)?.pseudoElement ?? "").includes("view-transition"))
          .map((a) => {
            const eff = a.effect as KeyframeEffect;
            const kf = eff.getKeyframes();
            const timing = eff.getComputedTiming();
            return {
              pseudo: String(eff.pseudoElement),
              name: (a as CSSAnimation).animationName ?? "",
              duration: Number(timing.duration) || 0,
              delay: Number(timing.delay) || 0,
              translate: kf.map((k) => (typeof k.translate === "string" ? Math.abs(parseFloat(k.translate)) || 0 : 0)),
              opacity: kf.map((k) => (k.opacity == null ? 1 : Number(k.opacity))),
            };
          });
      });
      return t;
    }) as typeof document.startViewTransition;
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.locator("nav.bottom-nav [data-tab='chat']").click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __anims: unknown }).__anims !== null)).toBe(true);
  const anims = await page.evaluate(() => (window as unknown as { __anims: Anim[] }).__anims);
  const byName = (n: string) => anims.filter((a) => a.name === n);
  // eski sahifa chapga ozgina siljiydi va so'nadi, yangisi o'ngdan ozgina kirib paydo bo'ladi
  expect(byName("tab-out-left").length).toBeGreaterThan(0);
  expect(byName("tab-in-right").length).toBeGreaterThan(0);
  expect(byName("tab-fade-out").length).toBeGreaterThan(0);
  expect(byName("tab-fade-in").length).toBeGreaterThan(0);
  for (const a of [...byName("tab-out-left"), ...byName("tab-in-right")]) expect(Math.max(...a.translate)).toBeLessThanOrEqual(64);
  for (const a of byName("tab-fade-out")) expect(a.pseudo).toContain("view-transition-old");
  for (const a of byName("tab-fade-in")) expect(a.pseudo).toContain("view-transition-new");
  // jami ~0.3 s: sezilarli, lekin sust emas
  expect(Math.max(...anims.map((a) => a.duration + a.delay))).toBeLessThanOrEqual(400);
});

test("kamroq harakat tanlanganda: bo'lim almashadi, surilish — oniy", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const w = window as unknown as { __vtLongest: number };
    w.__vtLongest = -1;
    const orig = document.startViewTransition?.bind(document);
    if (!orig) return;
    document.startViewTransition = ((arg: Parameters<typeof orig>[0]) => {
      const t = orig(arg);
      void t.ready.then(() => {
        const vt = document.getAnimations().filter((a) => String((a.effect as KeyframeEffect | null)?.pseudoElement ?? "").includes("view-transition"));
        w.__vtLongest = Math.max(0, ...vt.map((a) => Number(a.effect?.getComputedTiming().duration) || 0));
      });
      return t;
    }) as typeof document.startViewTransition;
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.locator("nav.bottom-nav [data-tab='chat']").click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __vtLongest: number }).__vtLongest)).toBe(0);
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

