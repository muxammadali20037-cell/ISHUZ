import { expect, test, type Page } from "@playwright/test";
import { USERS, asGuest, asMode, gatewayUrl, loginAs, sql } from "../support";

/**
 * «Ovoz bilan aytish» (ega, 2026-12-16: "gapirsa matnga xatosiz tushunib yo'naltirib beradi — 3 tilda"). Stendda: brauzerning
 * soxta mikrofoni (Chromium "fake device" — signal tovushi) va soxta OpenAI (shlyuz): test keyingi "aytilgan gap"ni qo'yadi.
 * Tekshiriladi: yozish → to'xtatish → matn → o'sha joyning odatiy yo'li (qidiruv, chatdagi e'lon, vakansiya yordamchisi);
 * OpenAI'ga ketgan so'rov (model, 3 til ishorasi, ovoz turi); juda qisqa va bo'sh ovoz.
 */
test.use({
  permissions: ["microphone"],
  launchOptions: {
    ...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}),
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
  },
  serviceWorkers: "block",
});

const lastAi = (page: Page) => page.locator("[data-guided-ai]").last();
const settled = (page: Page) => expect(page.locator("[data-guided-ai='thinking'], [data-guided-ai='searching']")).toHaveCount(0, { timeout: 20_000 });

async function nextSaid(page: Page, text: string) {
  const res = await page.request.post(`${gatewayUrl}/openai/__e2e/transcript`, { data: { text } });
  expect(res.ok()).toBe(true);
}
async function lastRequest(page: Page) {
  return (await (await page.request.get(`${gatewayUrl}/openai/__e2e/transcription`)).json()) as { model: string; languages: string[]; prompt: string; type: string; bytes: number; filename: string };
}
/** mikrofonni bosadi, ~1,2 soniya "gapiradi", yana bosadi */
async function speak(page: Page, where: string) {
  const mic = page.locator(`[data-voice='${where}']`);
  await expect(mic).toBeVisible();
  await expect(mic).toHaveAttribute("aria-label", "Ovoz bilan aytish");
  await mic.click();
  await expect(mic).toHaveAttribute("data-voice-state", "recording");
  await expect(mic).toHaveAttribute("aria-label", "To'xtatish va yuborish");
  await page.waitForTimeout(1300);
  await mic.click();
}

// soxta OpenAI'dagi "keyingi aytilgan gap" — umumiy: bu fayl testlari ketma-ket
test.describe.configure({ mode: "serial" });

test.beforeEach(async () => {
  await sql("delete from public.rate_limits where key like 'voice:%'");
});

test("bosh sahifa: gapirdi → matnga aylandi → o'zi qidirildi; OpenAI'ga — gpt-transcribe, o'zbek/rus/ingliz ishorasi", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_place" });
  await page.goto("/");
  await expect(page.locator("form[data-home-search][data-hydrated]")).toBeVisible();
  await nextSaid(page, "Toshkentdan oshpaz ishi kerak");
  await speak(page, "home");
  // yozayotganda maydon ko'rsatmasi — "Gapiring… 0:01"
  await expect(page.locator("[data-ai-you]").last()).toHaveText("Siz: Toshkentdan oshpaz ishi kerak", { timeout: 20_000 });
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", /^(results|none)$/);

  const req = await lastRequest(page);
  expect(req.model).toBe("gpt-transcribe");
  expect(req.languages).toEqual(["uz", "ru", "en"]);
  expect(req.prompt).toContain("Ish topdim");
  expect(req.type).toMatch(/^audio\/(webm|ogg|mp4)/);
  expect(req.bytes).toBeGreaterThan(500);
  // xarajat chegarasi hisoblanadi (IP va kun)
  expect(await sql("select key from public.rate_limits where key = 'voice:day'")).toHaveLength(1);
});

test("chatda: «o'zim haqimda e'lon» va kasb — ovoz bilan; yozayotganda «Gapiring…» ko'rsatmasi", async ({ page, context }) => {
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerB]);
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_place" });
  await page.goto("/chat?post=new");
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-profession");
  const box = page.locator("form[data-hydrated] #start-chat-text");
  await expect(box).toBeVisible();
  await nextSaid(page, "Men oshpazman");
  const mic = page.locator("[data-voice='chat']");
  await mic.click();
  await expect(box).toHaveAttribute("placeholder", /^Gapiring… 0:0\d — tugatgach ■ ni bosing$/);
  await page.waitForTimeout(1300);
  await mic.click();
  await expect(page.locator("[data-ai-you]").last()).toHaveText("Siz: Men oshpazman", { timeout: 20_000 });
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", /^post-(region|phone)$/);
  // matn yozilsa — mikrofon o'rnida faqat "Yuborish"
  await box.fill("Toshkent");
  await expect(mic).toHaveCount(0);
});

test("vakansiya yordamchisi: bir gapni aytdi — tushunildi, keyingi qadam", async ({ page, context }) => {
  await sql("delete from public.vacancies where owner_profile_id = $1", [USERS.employer]);
  await sql(
    `insert into public.employer_profiles (profile_id, employer_type, display_name, onboarding_completed_at) values ($1, 'person', 'Dilnoza', now())
     on conflict (profile_id) do update set employer_type = 'person', display_name = 'Dilnoza'`,
    [USERS.employer],
  );
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await page.goto("/post/vacancy?ai=1");
  await expect(page.locator("[data-vacancy-guide]")).toBeVisible();
  await expect(page.locator("[data-vacancy-guide][aria-busy]")).toHaveCount(0);
  await nextSaid(page, "Chilonzordagi kafemizga oshpaz kerak, oyligi 5 mln");
  await speak(page, "guide");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bog'lanish uchun telefon", { timeout: 20_000 });
  const understood = page.locator("[data-guide-understood]");
  for (const x of ["Oshpaz", "Chilonzor", "5 mln"]) await expect(understood).toContainText(x);
});

test("juda qisqa bosish — yuborilmaydi; ovoz eshitilmasa — aytiladi", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await page.goto("/");
  await expect(page.locator("form[data-home-search][data-hydrated]")).toBeVisible();
  const mic = page.locator("[data-voice='home']");
  await mic.click();
  await expect(mic).toHaveAttribute("data-voice-state", "recording");
  await mic.click();
  await expect(page.getByText("Juda qisqa. Mikrofonni bosing, gapiring, so'ng yana bosing.")).toBeVisible();
  await expect(mic).toHaveAttribute("data-voice-state", "idle");
  expect(await sql("select 1 from public.rate_limits where key = 'voice:day'")).toHaveLength(0);

  await nextSaid(page, "");
  await speak(page, "home");
  await expect(page.getByText("Ovoz eshitilmadi. Yana bir bor aniqroq gapiring.")).toBeVisible({ timeout: 20_000 });
  await expect(page).toHaveURL(/\/$/);
});
