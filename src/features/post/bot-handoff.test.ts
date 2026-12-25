import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ getServerEnv: () => ({ TELEGRAM_BOT_USERNAME: "@ish_topdim_bot" }) }));

const { SITE_POST_START_PREFIX, parseSitePostToken, sitePostToken } = await import("./bot-handoff");

/**
 * «Telegram bot orqali joylash» havolasi (2026-12-25): /start parametri Telegram chegarasiga sig'adi (64 belgi,
 * [A-Za-z0-9_-]) va bot uni qayta o'qiy oladi.
 */
describe("site post token", () => {
  const id = "4b0c7a52-6f4c-4f3e-9c55-1d2e3f4a5b6c";
  const secret = "AbCdEfGhIjKlMnOpQrStUv"; // 22 belgi (16 bayt base64url)

  it("Telegram /start chegarasiga sig'adi va qaytib o'qiladi", () => {
    const param = `${SITE_POST_START_PREFIX}${sitePostToken(id, secret)}`;
    expect(param.length).toBeLessThanOrEqual(64);
    expect(param).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(parseSitePostToken(param.slice(SITE_POST_START_PREFIX.length))).toEqual({ id, secret });
  });

  it("buzilgan yoki boshqa havolalar — null", () => {
    expect(parseSitePostToken("")).toBeNull();
    expect(parseSitePostToken(`${id}.${secret}`)).toBeNull();
    expect(parseSitePostToken(sitePostToken(id, secret).slice(1))).toBeNull();
    expect(parseSitePostToken(`${sitePostToken(id, secret)}x`)).toBeNull();
  });
});
