import { expect, test, type Page } from "@playwright/test";
import { USERS, asGuest, asMode, gatewayUrl, loginAs, sql } from "../support";

/**
 * «Ovoz bilan aytish» — Claude ilovasidagidek (ega, 2026-12-16, video): gapirayotganda so'zlar shu zahoti ko'rinadi; pastda
 * ✕ (bekor), to'lqin, ■ (matn maydonda qoladi), ↑ (darhol yuboriladi). Jonli tanish — OpenAI Realtime (WebRTC); bo'lmasa —
 * qurilmada yozilgan ovoz /api/voice'ga (zaxira). Stendda: Chromium soxta mikrofoni; soxta OpenAI (shlyuz) — keyingi "aytilgan
 * gap"ni test qo'yadi; jonli ulanish shlyuzda yo'q (zaxira yo'l ishlaydi), jonli so'zlar esa brauzerda soxta WebRTC bilan.
 */
test.use({
  permissions: ["microphone"],
  launchOptions: {
    ...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}),
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
  },
  serviceWorkers: "block",
});
// soxta OpenAI'dagi "keyingi aytilgan gap" — umumiy: bu fayl testlari ketma-ket
test.describe.configure({ mode: "serial" });

const lastAi = (page: Page) => page.locator("[data-guided-ai]").last();
const settled = (page: Page) => expect(page.locator("[data-guided-ai='thinking'], [data-guided-ai='searching']")).toHaveCount(0, { timeout: 20_000 });

async function nextSaid(page: Page, text: string) {
  expect((await page.request.post(`${gatewayUrl}/openai/__e2e/transcript`, { data: { text } })).ok()).toBe(true);
}
async function lastRequest(page: Page) {
  return (await (await page.request.get(`${gatewayUrl}/openai/__e2e/transcription`)).json()) as { model: string; languages: string[]; prompt: string; type: string; bytes: number };
}
/** mikrofon → aytish paneli (✕ / to'lqin / ■ / ↑) */
async function startSpeaking(page: Page, where: string) {
  const mic = page.locator(`[data-voice='${where}']`);
  await expect(mic).toBeVisible();
  await expect(mic).toHaveAttribute("aria-label", "Ovoz bilan aytish");
  await mic.click();
  const panel = page.locator(`[data-dictation='${where}']`);
  await expect(panel).toHaveAttribute("data-dictation-phase", "listening");
  await expect(panel.locator("[data-dictation-text]")).toHaveText("Gapiring…");
  return panel;
}

test.beforeEach(async () => {
  await sql("delete from public.rate_limits where key like 'voice%'");
});

test("bosh sahifa: gapirdi → ↑ → matnga aylandi va o'zi qidirildi (zaxira yo'l); OpenAI'ga — gpt-transcribe, kontekst; jonli qo'ng'iroq sozlamasi", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_place" });
  await page.goto("/");
  await expect(page.locator("form[data-home-search][data-hydrated]")).toBeVisible();
  await nextSaid(page, "Toshkentdan oshpaz ishi kerak");
  const panel = await startSpeaking(page, "home");
  await expect(panel.locator("[data-dictation-time]")).toHaveText(/^0:0[1-9]$/);
  await panel.locator("[data-dictation-send]").click();
  await expect(page.locator("[data-ai-you]").last()).toHaveText("Siz: Toshkentdan oshpaz ishi kerak", { timeout: 20_000 });
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", /^(results|none)$/);

  const req = await lastRequest(page);
  expect(req.model).toBe("gpt-transcribe");
  // til ishorasi yo'q: OpenAI 'uz'ni rad etadi (2026-12-17 tekshiruvi) — til o'zi aniqlanadi
  expect(req.languages).toEqual([]);
  expect(req.prompt).toContain("Ish topdim");
  expect(req.type).toMatch(/^audio\/(webm|ogg|mp4)/);
  expect(req.bytes).toBeGreaterThan(500);
  // jonli ulanishga urinildi: sessiya sozlamasi serverda (kalit brauzerga berilmaydi)
  const live = (await (await page.request.get(`${gatewayUrl}/openai/__e2e/live-call`)).json()) as {
    session: { type: string; audio: { input: { transcription: Record<string, unknown> } } };
    sdpBytes: number;
    safety: string;
  };
  expect(live.session.type).toBe("transcription");
  expect(live.session.audio.input.transcription).toMatchObject({ model: "gpt-live-transcribe", delay: "low" });
  // gpt-live-transcribe 'uz' til ishorasini rad etadi (2026-12-17 tekshiruvi) — til o'zi aniqlanadi
  expect(live.session.audio.input.transcription).not.toHaveProperty("languages");
  expect(live.sdpBytes).toBeGreaterThan(50);
  expect(live.safety).toMatch(/^[0-9a-f]{16,}$/);
  // xarajat chegaralari hisoblanadi
  expect(await sql("select key from public.rate_limits where key in ('voice:day', 'voice-live:day')")).toHaveLength(2);
});

test("jonli: gapirayotganda so'zlar shu zahoti chiqib turadi; ↑ — yakuniy matn aniq yo'ldan; u ishlamasa — jonli matn", async ({ page, context }) => {
  // brauzerdagi WebRTC — soxta: OpenAI Realtime kabi delta va yakuniy matnni yuboradi
  await context.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__liveDeltas = ["Toshkent", "dan oshpaz", " ishi kerak"];
    w.__liveFinal = "Toshkentdan oshpaz ishi kerak.";
    class FakeChannel {
      readyState = "open";
      onmessage: ((e: { data: string }) => void) | null = null;
      emit(o: unknown) {
        this.onmessage?.({ data: JSON.stringify(o) });
      }
      send(m: string) {
        if (JSON.parse(m).type === "input_audio_buffer.commit") {
          w.__commits = ((w.__commits as number) ?? 0) + 1;
          setTimeout(() => this.emit({ type: "conversation.item.input_audio_transcription.completed", item_id: "it1", transcript: w.__liveFinal }), 100);
        }
      }
      close() {
        this.readyState = "closed";
      }
    }
    class FakePeer {
      dc = new FakeChannel();
      addTrack() {}
      createDataChannel() {
        return this.dc;
      }
      async createOffer() {
        return { type: "offer", sdp: "v=0\r\nfake-offer" };
      }
      async setLocalDescription() {}
      async setRemoteDescription() {
        const parts = w.__liveDeltas as string[];
        parts.forEach((d, i) => setTimeout(() => this.dc.emit({ type: "conversation.item.input_audio_transcription.delta", item_id: "it1", delta: d }), 900 * (i + 1)));
      }
      close() {}
    }
    w.RTCPeerConnection = FakePeer;
  });
  let batchCalls = 0;
  let batchDown = false;
  await page.route("**/api/voice/live", (r) => r.fulfill({ status: 200, contentType: "application/sdp", body: "v=0\r\nfake-answer" }));
  await page.route("**/api/voice", (r) => {
    batchCalls++;
    return batchDown ? r.fulfill({ status: 502, contentType: "application/json", body: '{"ok":false,"error":"failed"}' }) : r.continue();
  });
  // aniq yo'l (gpt-transcribe) — nuqtasiz; jonli yakuniy — nuqta bilan: qaysi biri yuborilgani ko'rinadi
  await nextSaid(page, "Toshkentdan oshpaz ishi kerak");
  await asGuest(context);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_place" });
  await page.goto("/");
  await expect(page.locator("form[data-home-search][data-hydrated]")).toBeVisible();
  const panel = await startSpeaking(page, "home");
  const live = panel.locator("[data-dictation-text]");
  // aytilayotgan so'zlar — darhol, bo'lak-bo'lak
  await expect(live).toHaveText("Toshkentdan oshpaz");
  await expect(live).toHaveText("Toshkentdan oshpaz ishi kerak");
  await panel.locator("[data-dictation-send]").click();
  await expect(page.locator("[data-ai-you]").last()).toHaveText("Siz: Toshkentdan oshpaz ishi kerak", { timeout: 20_000 });
  expect(await page.evaluate(() => (window as unknown as { __commits: number }).__commits)).toBe(1);
  expect(batchCalls).toBe(1);

  // aniq yo'l ishlamadi — gapirayotganda ko'ringan (jonli) matn yuboriladi, xato chiqmaydi
  batchDown = true;
  await settled(page);
  await page.goto("/");
  await expect(page.locator("form[data-home-search][data-hydrated]")).toBeVisible();
  const again = await startSpeaking(page, "home");
  await expect(again.locator("[data-dictation-text]")).toHaveText("Toshkentdan oshpaz ishi kerak");
  await again.locator("[data-dictation-send]").click();
  await expect(page.locator("[data-ai-you]").last()).toHaveText("Siz: Toshkentdan oshpaz ishi kerak.", { timeout: 20_000 });
  await expect(page.getByText("Ovozni matnga aylantirib bo'lmadi")).toHaveCount(0);
});

test("chatda: ■ — matn maydonda qoladi (tuzatib yuboriladi); ✕ — hech narsa yuborilmaydi", async ({ page, context }) => {
  await sql("delete from public.worker_profiles where profile_id = $1", [USERS.workerB]);
  await loginAs(context, USERS.workerB);
  await asMode(context, "worker");
  await context.clearCookies({ name: "ib_place" });
  await page.goto("/chat?post=new");
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-profession");
  const box = page.locator("form[data-hydrated] #start-chat-text");
  await expect(box).toBeAttached();

  // ✕
  let panel = await startSpeaking(page, "chat");
  await page.waitForTimeout(800);
  await panel.locator("[data-dictation-cancel]").click();
  await expect(panel).toHaveCount(0);
  await expect(box).toHaveValue("");
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-profession");

  // ■ — matn maydonga, yuborilmaydi
  await nextSaid(page, "Men oshpazman");
  panel = await startSpeaking(page, "chat");
  await page.waitForTimeout(1300);
  await panel.locator("[data-dictation-stop]").click();
  await expect(box).toHaveValue("Men oshpazman", { timeout: 20_000 });
  await expect(page.locator("[data-dictation='chat']")).toHaveCount(0);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", "post-profession");
  // o'zi yuboradi — odatiy yo'l
  await box.press("Enter");
  await expect(page.locator("[data-ai-you]").last()).toHaveText("Siz: Men oshpazman");
  await settled(page);
  await expect(lastAi(page)).toHaveAttribute("data-guided-ai", /^post-(region|phone)$/);
  // matn yozilsa — mikrofon o'rnida faqat "Yuborish"
  await box.fill("Toshkent");
  await expect(page.locator("[data-voice='chat']")).toHaveCount(0);
});

test("vakansiya yordamchisi: bir gapni aytdi → ↑ — tushunildi, keyingi qadam", async ({ page, context }) => {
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
  const panel = await startSpeaking(page, "guide");
  await page.waitForTimeout(1300);
  await panel.locator("[data-dictation-send]").click();
  // 2026-12-19: hamma savol bittadan — kasbdan keyingi savol (oshpaz: ish joyi), gapdagilari belgilangan
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Qayerda ishlaydi?", { timeout: 20_000 });
  for (const x of ["Oshpaz", "Chilonzor", "5 mln"]) await expect(page.locator("[data-guide-understood]")).toContainText(x);
});

test("juda qisqa — yuborilmaydi; ovoz eshitilmasa — aytiladi", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  await page.goto("/");
  await expect(page.locator("form[data-home-search][data-hydrated]")).toBeVisible();
  // tasodifan bosib, darhol qo'yib yubordi (0,6 soniyadan qisqa)
  await page.evaluate(async () => {
    (document.querySelector("[data-voice='home']") as HTMLButtonElement).click();
    for (let i = 0; i < 40 && !document.querySelector("[data-dictation-send]"); i++) await new Promise((r) => setTimeout(r, 25));
    (document.querySelector("[data-dictation-send]") as HTMLButtonElement).click();
  });
  await expect(page.getByText("Juda qisqa. Mikrofonni bosing, gapiring, so'ng yana bosing.")).toBeVisible();
  await expect(page.locator("[data-dictation='home']")).toHaveCount(0);
  expect(await sql("select 1 from public.rate_limits where key = 'voice:day'")).toHaveLength(0);

  await nextSaid(page, "");
  const panel = await startSpeaking(page, "home");
  await page.waitForTimeout(1300);
  await panel.locator("[data-dictation-send]").click();
  await expect(page.getByText("Ovoz eshitilmadi. Yana bir bor aniqroq gapiring.")).toBeVisible({ timeout: 20_000 });
  await expect(page).toHaveURL(/\/$/);
});
