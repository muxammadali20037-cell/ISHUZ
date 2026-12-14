import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * 0104 · «Hali ish qidiryapsizmi?»: bot xabari ostidagi tugmalar. «✅ Ha, qidiryapman» — e'lonlar turadi;
 * «🎉 Ishga joylashdim» — barcha ochiq e'lonlar yopiladi. Bosilgan xabar natija bilan almashtiriladi (tugmalar yo'qoladi).
 */
const bot = vi.hoisted(() => ({
  answerCallback: vi.fn(async () => null),
  editBotMessage: vi.fn(async () => ({ message_id: 7 }) as unknown),
  sendTelegramMessage: vi.fn(async () => ({ message_id: 8 }) as unknown),
}));
const rpc = vi.hoisted(() => vi.fn());
const account = vi.hoisted(() => ({ value: { profile_id: "11111111-1111-4111-8111-111111111111", language_code: "uz", profiles: { locale: "uz", is_blocked: false } } as unknown }));
const track = vi.hoisted(() => vi.fn(async () => undefined));
const revalidate = vi.hoisted(() => vi.fn());

vi.mock("server-only", () => ({}));
vi.mock("next/cache", async (orig) => ({ ...(await orig<typeof import("next/cache")>()), revalidateTag: revalidate }));
vi.mock("@/lib/env", () => ({ getServerEnv: () => ({ TELEGRAM_WEBHOOK_SECRET: "s3cret", APP_URL: "https://ishuz.example" }) }));
vi.mock("@/lib/telegram/bot", async (orig) => {
  const real = await orig<typeof import("@/lib/telegram/bot")>();
  return { ...real, ...bot, syncBotMenuButtonOnce: vi.fn() };
});
vi.mock("@/features/analytics/server", () => ({ trackServer: track }));
vi.mock("@/lib/supabase/admin", () => {
  const chain = (table: string) => {
    const q = {
      select: () => q,
      eq: () => q,
      maybeSingle: async () => ({ data: table === "telegram_accounts" ? account.value : table === "app_settings" ? { value: 14 } : null, error: null }),
    };
    return q;
  };
  return { createAdminClient: () => ({ rpc, from: chain }) };
});

const PROFILE = "11111111-1111-4111-8111-111111111111";
const update = (data: string) => ({
  update_id: 2001,
  callback_query: {
    id: "cb1",
    from: { id: 555, is_bot: false, first_name: "Ali", language_code: "uz" },
    message: { message_id: 7, chat: { id: 555, type: "private" } },
    data,
  },
});
const post = async (body: unknown) => {
  const { POST } = await import("./route");
  return POST(
    new NextRequest("https://ishuz.example/api/telegram/webhook", {
      method: "POST",
      headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": "s3cret" },
      body: JSON.stringify(body),
    }),
  );
};
const answerWith = (result: unknown) =>
  rpc.mockImplementation(async (fn: string) => ({ data: fn === "telegram_update_first_seen" ? true : fn === "answer_still_looking_for" ? result : null, error: null }));
type Kb = { inline_keyboard: { text: string; web_app?: { url: string }; callback_data?: string }[][] };
const edited = () => bot.editBotMessage.mock.calls[0] as unknown as [number, number, string, Kb];

describe("telegram webhook: «Hali ish qidiryapsizmi?»", () => {
  // route og'ir modul: birinchi import sovuq keshda 5 s dan oshishi mumkin — testdan oldin yuklanadi
  beforeAll(async () => {
    await import("./route");
  }, 60_000);
  beforeEach(() => {
    vi.clearAllMocks();
    account.value = { profile_id: PROFILE, language_code: "uz", profiles: { locale: "uz", is_blocked: false } };
  });

  it("«Ha, qidiryapman» — javob saqlanadi, xabar «Rahmat… 14 kundan keyin» bilan almashadi, tugmalar yo'qoladi", async () => {
    answerWith({ answer: "looking", closed: 0, open: 2 });
    const res = await post(update("sl:y"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ callback: "still_looking" });
    expect(rpc).toHaveBeenCalledWith("answer_still_looking_for", { p_profile_id: PROFILE, p_answer: "looking" });
    expect(bot.answerCallback).toHaveBeenCalledWith("cb1");
    const [chatId, messageId, html, kb] = edited();
    expect([chatId, messageId]).toEqual([555, 7]);
    expect(html).toContain("<b>Hali ish qidiryapsizmi?</b>");
    expect(html).toContain("Rahmat! E'lonlaringiz ro'yxatda turibdi. 14 kundan keyin");
    expect(kb).toEqual({ inline_keyboard: [] });
    expect(track).not.toHaveBeenCalled();
  });

  it("«Ishga joylashdim» — e'lonlar yopiladi, tabrik va «E'lonlarim» (yopilganlar) tugmasi, statistika yoziladi", async () => {
    answerWith({ answer: "found", closed: 2, open: 0 });
    await post(update("sl:f"));
    expect(rpc).toHaveBeenCalledWith("answer_still_looking_for", { p_profile_id: PROFILE, p_answer: "found" });
    const [, , html, kb] = edited();
    expect(html).toContain("Tabriklaymiz! E'lonlaringiz yopildi");
    expect(kb.inline_keyboard[0]![0]).toEqual({ text: "E'lonlarim", web_app: { url: "https://ishuz.example/cabinet/elonlar?holat=yakunlangan" } });
    expect(track).toHaveBeenCalledWith("outcome_found_job", PROFILE);
    expect(track).toHaveBeenCalledWith("outcome_report", PROFILE, { kind: "found_job", source: "telegram" });
    expect(revalidate).toHaveBeenCalledWith("public-feed", "max");
  });

  it("e'lonlar allaqachon yopiq — «ochiq e'loningiz yo'q», statistika yozilmaydi", async () => {
    answerWith({ answer: "found", closed: 0, open: 0 });
    await post(update("sl:f"));
    expect(edited()[2]).toContain("Hozir ochiq e'loningiz yo'q");
    expect(track).not.toHaveBeenCalled();
  });

  it("xabarni o'zgartirib bo'lmasa — yangi xabar yuboriladi", async () => {
    answerWith({ answer: "looking", closed: 0, open: 1 });
    bot.editBotMessage.mockResolvedValueOnce(null);
    await post(update("sl:y"));
    expect(bot.sendTelegramMessage).toHaveBeenCalledWith(555, expect.stringContaining("Rahmat!"), undefined);
  });

  it("baza xato bersa — «saqlab bo'lmadi» va ilovaga yo'l", async () => {
    rpc.mockImplementation(async (fn: string) => (fn === "telegram_update_first_seen" ? { data: true, error: null } : { data: null, error: { message: "boom" } }));
    await post(update("sl:f"));
    const [, , html, kb] = edited();
    expect(html).toContain("Javobni saqlab bo'lmadi");
    expect(kb.inline_keyboard[0]![0]!.web_app?.url).toBe("https://ishuz.example/cabinet/elonlar");
  });

  it("bloklangan hisob — baza chaqirilmaydi", async () => {
    account.value = { profile_id: PROFILE, language_code: "uz", profiles: { locale: "uz", is_blocked: true } };
    answerWith({ answer: "found", closed: 2, open: 0 });
    await post(update("sl:f"));
    expect(rpc).not.toHaveBeenCalledWith("answer_still_looking_for", expect.anything());
    expect(bot.editBotMessage).not.toHaveBeenCalled();
  });

  it("Telegram hisobi profilga bog'lanmagan — hech narsa yopilmaydi", async () => {
    account.value = null;
    await post(update("sl:f"));
    expect(rpc).not.toHaveBeenCalledWith("answer_still_looking_for", expect.anything());
    expect(edited()[2]).toContain("Javobni saqlab bo'lmadi");
  });
});
