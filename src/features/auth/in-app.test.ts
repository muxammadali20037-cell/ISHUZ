import { describe, expect, it } from "vitest";
import { telegramAppHref } from "./in-app";

const IG_ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-A546E; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 Instagram 350.0";
const CHROME_ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const TME = "https://t.me/ishtopdim_bot?start=w_" + "a".repeat(43);

describe("Telegram'ni o'rnatilgan oynadan ochish (ega, 2026-12-22: kod kelmayapti)", () => {
  it("Android'dagi Instagram/WebView — Telegram ilovasi intent bilan, start parametri o'sha; ilova bo'lmasa — t.me", () => {
    expect(telegramAppHref(TME, IG_ANDROID)).toBe(
      `intent://resolve?domain=ishtopdim_bot&start=w_${"a".repeat(43)}#Intent;scheme=tg;S.browser_fallback_url=${encodeURIComponent(TME)};end`,
    );
  });
  it("oddiy Chrome, iPhone, Telegram'ning o'z brauzeri — havola o'zgarmaydi", () => {
    expect(telegramAppHref(TME, CHROME_ANDROID)).toBe(TME);
    expect(telegramAppHref(TME, "Mozilla/5.0 (iPhone) Instagram 300.0")).toBe(TME);
    expect(telegramAppHref(TME, "Mozilla/5.0 (Linux; Android 14; wv) Telegram-Android/11.2")).toBe(TME);
  });
  it("t.me bo'lmagan yoki noto'g'ri havola — o'zgarmaydi", () => {
    expect(telegramAppHref("https://example.com/x?start=1", IG_ANDROID)).toBe("https://example.com/x?start=1");
    expect(telegramAppHref("nonsense", IG_ANDROID)).toBe("nonsense");
    expect(telegramAppHref("https://t.me/ishtopdim_bot?start=bad%20param", IG_ANDROID)).toBe("https://t.me/ishtopdim_bot?start=bad%20param");
    expect(telegramAppHref("https://t.me/ishtopdim_bot", IG_ANDROID)).toBe(`intent://resolve?domain=ishtopdim_bot#Intent;scheme=tg;S.browser_fallback_url=${encodeURIComponent("https://t.me/ishtopdim_bot")};end`);
  });
});
