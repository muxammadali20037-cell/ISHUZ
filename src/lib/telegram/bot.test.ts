import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const env = vi.hoisted(() => ({ APP_URL: "https://ishuz.vercel.app" }));
vi.mock("@/lib/env", () => ({ getServerEnv: () => env }));

const { miniAppBaseUrl } = await import("./bot");

describe("miniAppBaseUrl — Telegram Mini App manzili", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    env.APP_URL = "https://ishuz.vercel.app";
  });

  it("APP_URL deployga bog'langan Vercel manzili — loyihaning doimiy Vercel manzili olinadi", () => {
    env.APP_URL = "https://ishuz-33oillnat-team.vercel.app";
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "ishuz.vercel.app");
    expect(miniAppBaseUrl()).toBe("https://ishuz.vercel.app");
  });

  it("o'z domeni Vercel'ga qo'shilgan, lekin APP_URL hali eski — APP_URL qoladi (DNS tayyor bo'lmasa ham Mini App ishlaydi)", () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "ishtopdim.uz");
    expect(miniAppBaseUrl()).toBe("https://ishuz.vercel.app");
  });

  it("APP_URL o'z domeniga almashtirilgan — o'z domeni", () => {
    env.APP_URL = "https://ishtopdim.uz/";
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "ishtopdim.uz");
    expect(miniAppBaseUrl()).toBe("https://ishtopdim.uz");
  });
});
