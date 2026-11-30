import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * Brauzerda telefonni tasdiqlash (ega, 2026-11-30: SMS provayder yo'q — Google orqali kirgan ishchi telefon qadamida
 * qolib ketardi): sayt bir martalik bog'lash havolasini beradi, bot "✅ Tasdiqlash"dan keyin profilda raqam yo'q bo'lsa
 * Telegram bilgan raqamni yozadi yoki «📱 Raqamni yuborish» so'raydi.
 */
const bot = vi.hoisted(() => ({
  answerCallback: vi.fn(async () => null),
  sendTelegramMessage: vi.fn(async () => ({ message_id: 8 }) as unknown),
}));
const dispatch = vi.hoisted(() => ({ sendTelegramHtml: vi.fn(async () => ({ ok: true }) as unknown) }));
const rpc = vi.hoisted(() => vi.fn());
const db = vi.hoisted(() => ({
  ownPhone: null as string | null,
  tgPhone: null as string | null,
  takenBy: null as string | null,
  updates: [] as { table: string; values: Record<string, unknown>; eq: [string, unknown] }[],
}));

const PROFILE = "11111111-1111-4111-8111-111111111111";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ getServerEnv: () => ({ TELEGRAM_WEBHOOK_SECRET: "s3cret", APP_URL: "https://ishuz.example" }) }));
vi.mock("@/lib/telegram/bot", async (orig) => {
  const real = await orig<typeof import("@/lib/telegram/bot")>();
  return { ...real, ...bot, syncBotMenuButtonOnce: vi.fn() };
});
vi.mock("@/features/notifications/telegram-dispatch", async (orig) => ({
  ...(await orig<typeof import("@/features/notifications/telegram-dispatch")>()),
  sendTelegramHtml: dispatch.sendTelegramHtml,
}));
vi.mock("@/lib/supabase/admin", () => {
  const from = (table: string) => {
    const filters: [string, unknown][] = [];
    let update: Record<string, unknown> | null = null;
    const q = {
      select: () => q,
      eq: (field: string, value: unknown) => {
        filters.push([field, value]);
        if (update) db.updates.push({ table, values: update, eq: [field, value] });
        return q;
      },
      update: (values: Record<string, unknown>) => {
        update = values;
        return q;
      },
      maybeSingle: async () => {
        const [field] = filters[0] ?? [];
        if (table === "profiles") return { data: { locale: "uz", is_blocked: false }, error: null };
        if (table === "telegram_accounts") return { data: { phone: db.tgPhone }, error: null };
        if (table === "profile_contacts" && field === "profile_id") return { data: { phone: db.ownPhone }, error: null };
        if (table === "profile_contacts" && field === "phone") return { data: db.takenBy ? { profile_id: db.takenBy } : null, error: null };
        return { data: null, error: null };
      },
    };
    return q;
  };
  return { createAdminClient: () => ({ rpc, from }) };
});

const TOKEN = "A".repeat(43);
const post = async () => {
  const { POST } = await import("./route");
  return POST(
    new NextRequest("https://ishuz.example/api/telegram/webhook", {
      method: "POST",
      headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": "s3cret" },
      body: JSON.stringify({
        update_id: 2001,
        callback_query: {
          id: "cb1",
          from: { id: 555, is_bot: false, first_name: "Ali", language_code: "uz" },
          message: { message_id: 7, chat: { id: 555, type: "private" } },
          data: `lnk:${TOKEN}`,
        },
      }),
    }),
  );
};

const texts = () => (bot.sendTelegramMessage.mock.calls as unknown as [number, string, unknown?][]).map((c) => c[1]);

describe("telegram webhook: bog'langandan keyin telefon", () => {
  // route moduli og'ir (birinchi import bir necha soniya) — testlar vaqt chegarasiga tushmasin
  beforeAll(async () => {
    await import("./route");
  }, 60_000);

  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(db, { ownPhone: null, tgPhone: null, takenBy: null, updates: [] });
    rpc.mockImplementation(async (fn: string) => ({
      data: fn === "telegram_update_first_seen" ? true : fn === "consume_telegram_link_token" ? { status: "linked", profile_id: PROFILE, role: null } : null,
      error: null,
    }));
  });

  it("profilda ham, Telegram'da ham raqam yo'q — «📱 Raqamni yuborish» so'raladi", async () => {
    expect((await post()).status).toBe(200);
    expect(dispatch.sendTelegramHtml).toHaveBeenCalledWith(555, expect.stringContaining("bog'landi"), expect.anything());
    const call = (bot.sendTelegramMessage.mock.calls as unknown as [number, string, { keyboard?: { request_contact?: boolean }[][] }][]).find((c) => c[1].includes("Ish beruvchilar"));
    expect(call).toBeTruthy();
    expect(call![2].keyboard?.[0]?.[0]?.request_contact).toBe(true);
    expect(db.updates).toHaveLength(0);
  });

  it("Telegram raqamni allaqachon bilsa — profilga tasdiqlangan holda yoziladi, qayta so'ralmaydi", async () => {
    db.tgPhone = "+998901234567";
    await post();
    const upd = db.updates.find((u) => u.table === "profile_contacts");
    expect(upd?.values.phone).toBe("+998901234567");
    expect(typeof upd?.values.phone_verified_at).toBe("string");
    expect(upd?.eq).toEqual(["profile_id", PROFILE]);
    expect(texts().some((t) => t.includes("Raqamingiz ulandi"))).toBe(true);
    expect(texts().some((t) => t.includes("Ish beruvchilar"))).toBe(false);
  });

  it("Telegram bilgan raqam boshqa profilda band — yozilmaydi, raqam so'raladi", async () => {
    db.tgPhone = "+998901234567";
    db.takenBy = "99999999-9999-4999-8999-999999999999";
    await post();
    expect(db.updates.filter((u) => u.table === "profile_contacts")).toHaveLength(0);
    expect(texts().some((t) => t.includes("Ish beruvchilar"))).toBe(true);
  });

  it("profilda raqam bor — hech narsa so'ralmaydi", async () => {
    db.ownPhone = "+998901112233";
    await post();
    expect(texts().some((t) => t.includes("Ish beruvchilar"))).toBe(false);
    expect(db.updates).toHaveLength(0);
  });
});
