import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const env: Record<string, unknown> = {
  ESKIZ_EMAIL: "me@firm.uz",
  ESKIZ_PASSWORD: "pw",
};
vi.mock("@/lib/env", () => ({ getServerEnv: () => env }));
const counts = new Map<string, number>();
let unavailable = false;
vi.mock("@/lib/rate-limit", () => ({
  hitRate: async (key: string, limit: number) => {
    if (unavailable) return { ok: false, reason: "unavailable" };
    const n = (counts.get(key) ?? 0) + 1;
    counts.set(key, n);
    return n <= limit
      ? { ok: true, count: n }
      : { ok: false, reason: "limited", count: n };
  },
}));

const { smsLoginText, smsQuota, tashkentDay, SMS_LOGIN_TEMPLATE_DEFAULT } =
  await import("./sms-login");

afterEach(() => {
  counts.clear();
  unavailable = false;
  env.SMS_DAILY_LIMIT = undefined;
  env.SMS_LOGIN_TEMPLATE = undefined;
});

describe("SMS orqali kirish: matn va cheklar", () => {
  it("SMS matni: standart shablon (lotin, 1 ta SMS); Vercel'dagi shablon bilan almashtiriladi", () => {
    expect(smsLoginText("123456")).toBe(
      "ishtopdim.uz saytiga kirish kodi: 123456. Kodni hech kimga bermang.",
    );
    expect(SMS_LOGIN_TEMPLATE_DEFAULT.length).toBeLessThanOrEqual(160);
    env.SMS_LOGIN_TEMPLATE = "ISH TOPDIM kodi: {code}";
    expect(smsLoginText("000111")).toBe("ISH TOPDIM kodi: 000111");
  });

  it("kunlik chek (ega tanlagan 500) Toshkent sanasi bo'yicha; raqam 5/sutka, IP 10/sutka; hisoblagich ishlamasa — yuborilmaydi", async () => {
    expect(tashkentDay(new Date("2026-12-23T19:30:00Z"))).toBe("2026-12-24");
    env.SMS_DAILY_LIMIT = 3;
    for (let i = 0; i < 3; i++)
      expect(await smsQuota(`p${i}`, `ip${i}`)).toEqual({ ok: true });
    expect(await smsQuota("p9", "ip9")).toEqual({
      ok: false,
      reason: "daily",
      count: 4,
      limit: 3,
    });

    counts.clear();
    env.SMS_DAILY_LIMIT = undefined;
    for (let i = 0; i < 5; i++)
      expect((await smsQuota("same", `ip${i}`)).ok).toBe(true);
    expect(await smsQuota("same", "ipX")).toEqual({
      ok: false,
      reason: "phone",
    });
    for (let i = 0; i < 10; i++) await smsQuota(`ph${i}`, "oneip");
    expect(await smsQuota("phY", "oneip")).toEqual({ ok: false, reason: "ip" });

    unavailable = true;
    expect(await smsQuota("a", "b")).toEqual({
      ok: false,
      reason: "unavailable",
    });
  });
});
