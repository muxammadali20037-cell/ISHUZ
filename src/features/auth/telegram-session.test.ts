import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/env", () => ({ getServerEnv: () => ({ SUPABASE_SERVICE_ROLE_KEY: "test-service-role-secret" }) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

const { generateLoginCode, hashLoginCode, loginCodeMatches, normalizeContactPhone, startSessionForProfile, telegramEmail } = await import("./telegram-session");
const { createClient } = await import("@/lib/supabase/server");

describe("normalizeContactPhone", () => {
  it("Telegram kontakt formatlarini E.164 ga keltiradi", () => {
    expect(normalizeContactPhone("998901234567")).toBe("+998901234567");
    expect(normalizeContactPhone("+998 90 123-45-67")).toBe("+998901234567");
    expect(normalizeContactPhone("79161234567")).toBe("+79161234567");
  });
  it("noto'g'ri uzunlik → null", () => {
    expect(normalizeContactPhone("12345")).toBeNull();
    expect(normalizeContactPhone("1234567890123456")).toBeNull();
  });
});

describe("login kodlari", () => {
  it("6 xonali kod", () => {
    for (let i = 0; i < 50; i++) expect(generateLoginCode()).toMatch(/^\d{6}$/);
  });
  it("to'g'ri kod mos keladi, boshqa kod/raqam — yo'q", () => {
    const h = hashLoginCode("+998901234567", "123456");
    expect(loginCodeMatches("+998901234567", "123456", h)).toBe(true);
    expect(loginCodeMatches("+998901234567", "123457", h)).toBe(false);
    expect(loginCodeMatches("+998901234568", "123456", h)).toBe(false);
  });
  it("xesh sirga bog'liq (bazadagi xeshdan kodni tiklab bo'lmaydi)", () => {
    expect(hashLoginCode("+998901234567", "123456", "a")).not.toBe(hashLoginCode("+998901234567", "123456", "b"));
  });
  it("buzilgan xesh → false (xato tashlamaydi)", () => {
    expect(loginCodeMatches("+998901234567", "123456", "zz")).toBe(false);
    expect(loginCodeMatches("+998901234567", "123456", "")).toBe(false);
  });
  it("telegramEmail barqaror", () => {
    expect(telegramEmail(42)).toBe("tg_42@telegram.ishuz.local");
  });
});

describe("startSessionForProfile — magic-link poygasi", () => {
  type VerifyResult = { error: { message: string } | null };
  function setup(verifyResults: VerifyResult[]) {
    const generateLink = vi.fn(async () => ({ data: { properties: { hashed_token: `h${generateLink.mock.calls.length}` } }, error: null }));
    const admin = {
      auth: { admin: { getUserById: async () => ({ data: { user: { email: "u@example.test", banned_until: null } }, error: null }), generateLink } },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { is_blocked: false } }) }) }) }),
    };
    const verifyOtp = vi.fn(async () => verifyResults.shift() ?? { error: null });
    vi.mocked(createClient).mockResolvedValue({ auth: { verifyOtp } } as never);
    return { admin: admin as never, generateLink, verifyOtp };
  }

  it("havola bekor bo'lgan bo'lsa bir marta yangi havola bilan qayta urinadi", async () => {
    const { admin, generateLink, verifyOtp } = setup([{ error: { message: "Email link is invalid or has expired" } }, { error: null }]);
    await expect(startSessionForProfile(admin, "p1")).resolves.toBeUndefined();
    expect(generateLink).toHaveBeenCalledTimes(2);
    expect(verifyOtp).toHaveBeenCalledTimes(2);
  });

  it("ikkinchi urinish ham muvaffaqiyatsiz bo'lsa — xato (cheksiz aylanmaydi)", async () => {
    const expired = { error: { message: "Email link is invalid or has expired" } };
    const { admin, generateLink } = setup([expired, expired, expired]);
    await expect(startSessionForProfile(admin, "p1")).rejects.toThrow("verifyOtp: Email link is invalid or has expired");
    expect(generateLink).toHaveBeenCalledTimes(2);
  });

  it("boshqa xatoda qayta urinmaydi", async () => {
    const { admin, generateLink } = setup([{ error: { message: "Request rate limit reached" } }]);
    await expect(startSessionForProfile(admin, "p1")).rejects.toThrow("verifyOtp: Request rate limit reached");
    expect(generateLink).toHaveBeenCalledTimes(1);
  });
});
