import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { expect, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { sessionCookie } from "./stack/jwt.mjs";

/** up.sh yozgan stend ma'lumoti (tasodifiy JWT kaliti, baza, ilova manzili) */
export const stack = JSON.parse(fs.readFileSync(path.join(__dirname, ".stack/env.json"), "utf8")) as { secret: string; db: string; app: string; gateway?: string };
/** Supabase o'rnidagi lokal shlyuz (e2e/stack/gateway.mjs) */
export const gatewayUrl = stack.gateway ?? "http://localhost:54331";

export const USERS = {
  workerA: "7e2e0000-0000-4000-8000-000000000001",
  workerB: "7e2e0000-0000-4000-8000-000000000002",
  employer: "7e2e0000-0000-4000-8000-000000000003",
} as const;

const host = new URL(stack.app).hostname;

/**
 * Mehmon: cookie'lar tozalanadi, til — o'zbek lotin. Ilova rejimi (asMode) saqlanib qoladi — u qurilmadagi tanlov.
 * Birinchi ochilishdagi tanishtiruv "ko'rilgan" (ib_intro) — testlar sahifaning o'zini tekshiradi; tanishtiruvni intro.spec ochadi.
 * Kanal taklifi oynasi ham "ko'rilgan" (ib_channel) — uni channel-prompt.spec ochadi.
 */
export async function asGuest(ctx: BrowserContext) {
  const mode = (await ctx.cookies()).find((c) => c.name === "ib_mode");
  await ctx.clearCookies();
  await ctx.addCookies([
    { name: "ishuz_locale", value: "uz", domain: host, path: "/" },
    { name: "ib_intro", value: "1", domain: host, path: "/" },
    { name: "ib_consent", value: "1", domain: host, path: "/" },
    // "Telegram kanalimizga qo'shiling" oynasi ko'rilgan — uni channel-prompt.spec tekshiradi
    { name: "ib_channel", value: "1", domain: host, path: "/" },
    // birinchi kirgandagi tanishtiruv (app-tour) ko'rilgan — uni tour.spec ochadi
    { name: "ib_tour", value: "we", domain: host, path: "/" },
    // chat tepasidagi video-tushuntirish ko'rilgan — uni chat-intro.spec ochadi
    { name: "ib_intro_v", value: "1", domain: host, path: "/" },
    ...(mode ? [{ name: "ib_mode", value: mode.value, domain: host, path: "/" }] : []),
  ]);
}

/** Shu foydalanuvchi sifatida "kirish" (sessiya cookie'si sinov kaliti bilan imzolangan). `aal2` — ikki bosqichli kirish o'tilgan (admin panel) */
export async function loginAs(ctx: BrowserContext, userId: string, aal: "aal1" | "aal2" = "aal1") {
  await asGuest(ctx);
  const c = sessionCookie(userId, stack.secret, aal);
  await ctx.addCookies([{ ...c, domain: host, path: "/" }]);
}

/** Ilova rejimi (ish izlovchi / ish beruvchi) — shu qurilmadagi tanlov; asGuest/loginAs undan keyin ham saqlaydi */
export async function asMode(ctx: BrowserContext, mode: "worker" | "employer") {
  await ctx.addCookies([{ name: "ib_mode", value: mode, domain: host, path: "/" }]);
}

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const client = new Client({ connectionString: stack.db });
  await client.connect();
  try {
    return (await client.query(text, params)).rows as T[];
  } finally {
    await client.end();
  }
}

/** localStorage'dagi qoralama kalitlari va ularning egasi */
export async function draftKeys(page: Page): Promise<string[]> {
  return page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("ib_draft:")));
}

/**
 * Sahifa oqim bilan (streaming SSR) keladi: tayyor bo'lgan bo'lak avval yashirin <div hidden id="S:n"> ichida tushadi, so'ng
 * React skripti uni joyiga qo'yadi. Shu oraliqda (sekin CI mashinasida uzoqroq) bir xil element ikki nusxada turadi va
 * Playwright'ning qat'iy lokatorlari "2 elements" deb yiqiladi — foydalanuvchiga ko'rinmaydi (yashirin nusxa). Oqim tugashini
 * kutamiz (2026-11-28: telegram-fullscreen, telegram-startapp, tariffs flaky'larining sababi).
 */
export async function streamed(page: Page) {
  await page.waitForFunction(() => !document.querySelector('div[hidden][id^="S:"]'));
}

/** Forma serverda darhol chiziladi, lekin qurilmadagi qoralama o'qilguncha (inert, aria-busy) bosilmaydi — foydalanuvchi kabi kutamiz */
export async function formReady(page: Page) {
  await expect(page.locator('[aria-busy="true"][inert]')).toHaveCount(0);
}

/** Kasb tanlagichda qidirib, aynan shu nomli tanlanadigan kasbni ("Tanlash") tanlash — "Buxgalteriya" sohasini emas */
export async function pickProfession(page: Page, query: string, exact: string) {
  await formReady(page);
  await page.getByLabel("Kasb yoki sohani qidiring").fill(query);
  await page
    .getByRole("button")
    .filter({ has: page.getByText(exact, { exact: true }) })
    .filter({ hasText: "Tanlash" })
    .first()
    .click();
}

/** Hudud: viloyat → butun viloyat */
export async function pickWholeRegion(page: Page, region = "Toshkent shahri") {
  await page.getByRole("button", { name: new RegExp(`^${region}`) }).first().click();
  await page.getByRole("radio", { name: /^Butun (viloyat|shahar)/ }).click();
}

export async function next(page: Page) {
  await page.getByRole("button", { name: /^Davom etish/ }).click();
}

/** Shu foydalanuvchining qoralamasidagi ma'lumot (localStorage) */
export async function draftData(page: Page, key: string): Promise<Record<string, unknown> | null> {
  return page.evaluate((k) => {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw).data as Record<string, unknown>) : null;
  }, key);
}

/**
 * Avtomatik bloklash testlari uchun (moderation/enforce.ts): foydalanuvchining holati (blok, ishchi e'loni ommaviyligi,
 * vakansiyalar va ustalar e'lonlari holati) saqlanadi va qaytaruvchi funksiya beriladi — keyingi testlarga ta'sir qilmasin.
 */
export async function snapshotUser(id: string): Promise<() => Promise<void>> {
  const [p] = await sql<{ is_blocked: boolean }>("select is_blocked from public.profiles where id = $1", [id]);
  const workers = await sql<{ id: string; is_public: boolean }>("select id, is_public from public.worker_profiles where profile_id = $1", [id]);
  const vacancies = await sql<{ id: string; status: string }>("select id, status::text as status from public.vacancies where owner_profile_id = $1", [id]);
  const masters = await sql<{ id: string; status: string; reject_reason: string | null }>(
    "select id, status::text as status, reject_reason from public.master_listings where owner_profile_id = $1",
    [id],
  );
  return async () => {
    await sql("update public.profiles set is_blocked = $2, blocked_reason = null, blocked_at = null where id = $1", [id, p?.is_blocked ?? false]);
    for (const w of workers) await sql("update public.worker_profiles set is_public = $2 where id = $1", [w.id, w.is_public]);
    for (const v of vacancies) await sql("update public.vacancies set status = $2::public.vacancy_status where id = $1", [v.id, v.status]);
    for (const m of masters) {
      await sql("update public.master_listings set status = $2::public.master_listing_status, reject_reason = $3 where id = $1", [m.id, m.status, m.reject_reason]);
    }
  };
}


/**
 * Yordamchi — oddiy qidiruv (2026-11-16): matn yuborilgach so'rovnoma oynasi chiqadi ("Qanday ish?", "Qaysi hududda?",
 * "Oylik maosh qancha bo'lsin?"). Javoblarni (kerak bo'lsa) o'zgartirib "Qidirish" bosadi va yordamchi javobini qaytaradi.
 * `place` — select qiymati ("all", "remote", "<viloyat slug>"), `salary` — "...dan" tugmasi (so'm).
 * Topilganlar yashirin turadi (2026-11-19) — `show` (standart: ha) bo'lsa "Ko'rish" bosiladi va kartalar ochiladi.
 */
export async function quickSearch(page: Page, opts: { profession?: string; place?: string; show?: boolean } = {}) {
  const sheet = page.locator("[data-quick-sheet]");
  await expect(sheet).toBeVisible();
  if (opts.profession !== undefined) await sheet.locator("[data-quick-profession]").fill(opts.profession);
  if (opts.place) await sheet.locator("[data-quick-place]").selectOption(opts.place);
  await page.locator("[data-quick-submit]").click();
  // oyna yopilishi va "qidirilmoqda" holati bitta yangilanishda — oyna yopilgach, qidiruv tugashini kutamiz
  await expect(sheet).toBeHidden();
  await expect(page.locator("ol[aria-busy='true']")).toHaveCount(0);
  const answer = page.locator("[data-quick-answer]").last();
  await expect(answer).toBeVisible();
  if (opts.show !== false) await showFound(answer);
  return answer;
}

/** "N ta ish topildi" yonidagi "Ko'rish" — bosilsa kartalar ochiladi (topilmagan bo'lsa tugma yo'q — hech narsa qilmaydi) */
export async function showFound(answer: Locator) {
  const show = answer.locator("[data-quick-show]");
  if ((await show.count()) === 0) return;
  if ((await show.getAttribute("aria-expanded")) !== "true") await show.click();
  await expect(answer.locator("[data-quick-results]")).toBeVisible();
}

/**
 * Bosh ekran (bo'sh chat) — qidiruv qatori (ega, 2026-11-23, C varianti): pastdagi yozish maydoni o'rnida. Matn yozilib
 * yuboriladi; hudud — shu qurilmada eslab qolingani yoki "Butun O'zbekiston" (2026-12-15 dan maydonda tanlash yo'q), `region`
 * berilsa — o'shanisi. Suhbat boshlangach yozish — pastdagi maydon (#start-chat-text).
 */
export const homeBox = (page: Page) => page.locator("form[data-home-search][data-hydrated] [data-home-q]");
export async function homeSearch(page: Page, text: string, region?: string) {
  // 2026-12-15: bosh sahifada hudud tanlash yo'q (AI matndan tushunadi); aniq viloyat kerak bo'lsa — bosh sahifa formasi
  // yuboradigan manzilning o'zi (/chat?q=…&region=…)
  if (region) {
    await page.goto(`/chat?${new URLSearchParams({ q: text, region, from: "home" })}`);
    return;
  }
  const q = homeBox(page);
  await q.fill(text);
  await q.press("Enter");
}

/** Chatga yozish: bosh ekranda — qidiruv qatoridan (birinchi xabar), suhbat boshlangach — pastdagi yozish maydonidan */
/**
 * Chatdagi ishchi e'lonida telefondan keyingi jinsi, yosh, maosh savollari (ega, 2026-12-25) — o'tkazib yuboriladi
 * («O'tkazib yuborish», «O'tkazib yuborish», «Kelishiladi»), keyin tayyor karta.
 */
export async function skipPostPersonal(page: Page) {
  const last = page.locator("[data-guided-ai]").last();
  const idle = () => expect(page.locator("[data-guided-ai='thinking'], [data-guided-ai='searching']")).toHaveCount(0, { timeout: 20_000 });
  await expect(last).toHaveAttribute("data-guided-ai", "post-gender");
  await last.locator("[data-post-skip='post_gender']").click();
  await idle();
  await expect(last).toHaveAttribute("data-guided-ai", "post-age");
  await last.locator("[data-post-skip='post_age']").click();
  await idle();
  await expect(last).toHaveAttribute("data-guided-ai", "post-salary");
  await last.locator("[data-post-salary='negotiable']").click();
  await idle();
}

export async function chatSend(page: Page, text: string) {
  const home = page.locator("form[data-home-search][data-hydrated]");
  const box = page.locator("form[data-hydrated] #start-chat-text");
  // sahifa (yuklanish skeleti o'rniga) chizilib, skriptlari ulangach — qaysi biri ko'rinsa, o'sha
  await expect(home.or(box).first()).toBeVisible();
  if (await home.isVisible()) return homeSearch(page, text);
  await box.fill(text);
  await box.press("Enter");
}
