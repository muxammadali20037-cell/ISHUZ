import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/** Telegram orqali kirish so'rovi: qaytish sahifasi (0106) yoziladi; 0106 qo'llanmagan bazada — avvalgidek (sahifasiz) */
const rpc = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ getServerEnv: () => ({ TELEGRAM_BOT_USERNAME: "ishbot", TELEGRAM_BOT_TOKEN: "t" }) }));
vi.mock("@/lib/rate-limit", () => ({ hitRate: async () => ({ ok: true }) }));
vi.mock("@/lib/security/guard", () => ({ rejectUnsafeRequest: () => null }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));

const ID = "22222222-2222-4222-8222-222222222222";
const call = async (body: unknown) => {
  process.env.SUPABASE_SERVICE_ROLE_KEY = "srv";
  const { POST } = await import("./route");
  return POST(new NextRequest("https://ishuz.example/api/auth/telegram-web/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
};

describe("telegram-web/start", () => {
  beforeEach(() => rpc.mockReset());

  it("qaytish sahifasi — faqat ichki yo'l, so'rovga yoziladi", async () => {
    rpc.mockResolvedValue({ data: ID, error: null });
    const res = await call({ next: "/chat?post=1&h=abc" });
    expect(res.status).toBe(200);
    expect((await res.json()).url).toMatch(/^https:\/\/t\.me\/ishbot\?start=w_/);
    expect(rpc).toHaveBeenCalledWith("telegram_web_login_create", expect.objectContaining({ p_next_path: "/chat?post=1&h=abc" }));
    rpc.mockClear();
    await call({ next: "//evil.example/x" });
    expect(rpc.mock.calls[0]![1]).toMatchObject({ p_next_path: null });
  });

  it("0106 qo'llanmagan baza — qaytish sahifasisiz qayta so'raladi (kirish ishlayveradi)", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "PGRST202", message: "Could not find the function" } }).mockResolvedValueOnce({ data: ID, error: null });
    const res = await call({ next: "/chat?post=1" });
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc.mock.calls[1]![1]).not.toHaveProperty("p_next_path");
  });
});
