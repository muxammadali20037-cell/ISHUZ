import { describe, expect, it } from "vitest";
import { canonicalRedirect, siteHost } from "./canonical-host";

const base = { host: "ishuz.vercel.app", pathname: "/jobs", search: "?q=oshpaz", method: "GET", appUrl: "https://ishtopdim.uz", vercelEnv: "production" };

describe("eski Vercel manzilidan o'z domeniga o'tkazish", () => {
  it("sahifa — 308 uchun yangi manzil (yo'l va so'rov saqlanadi)", () => {
    expect(canonicalRedirect(base)).toBe("https://ishtopdim.uz/jobs?q=oshpaz");
    expect(canonicalRedirect({ ...base, pathname: "/", search: "" })).toBe("https://ishtopdim.uz/");
    // deployga bog'langan production manzil ham
    expect(canonicalRedirect({ ...base, host: "ishuz-abc123-team.vercel.app" })).toBe("https://ishtopdim.uz/jobs?q=oshpaz");
    expect(canonicalRedirect({ ...base, method: "HEAD" })).not.toBeNull();
  });

  it("APP_URL hali Vercel manzili bo'lsa yoki noto'g'ri bo'lsa — hech narsa qilmaydi", () => {
    expect(canonicalRedirect({ ...base, appUrl: "https://ishuz.vercel.app" })).toBeNull();
    expect(canonicalRedirect({ ...base, appUrl: undefined })).toBeNull();
    expect(canonicalRedirect({ ...base, appUrl: "not a url" })).toBeNull();
    expect(canonicalRedirect({ ...base, appUrl: "http://ishtopdim.uz" })).toBeNull();
  });

  it("API (Telegram, Payme, Click, cron), _next, .well-known — o'tkazilmaydi", () => {
    for (const pathname of ["/api/telegram/webhook", "/api/payments/payme", "/api/cron/tick", "/api", "/_next/data/x.json", "/.well-known/assetlinks.json"]) {
      expect(canonicalRedirect({ ...base, pathname }), pathname).toBeNull();
    }
  });

  it("POST, preview deploy, o'z domeni, lokal — o'tkazilmaydi", () => {
    expect(canonicalRedirect({ ...base, method: "POST" })).toBeNull();
    expect(canonicalRedirect({ ...base, vercelEnv: "preview", host: "ishuz-git-x-team.vercel.app" })).toBeNull();
    expect(canonicalRedirect({ ...base, vercelEnv: undefined })).toBeNull();
    expect(canonicalRedirect({ ...base, host: "ishtopdim.uz" })).toBeNull();
    expect(canonicalRedirect({ ...base, host: "www.ishtopdim.uz" })).toBeNull();
    expect(canonicalRedirect({ ...base, host: "localhost:3000" })).toBeNull();
  });

  it("siteHost", () => {
    expect(siteHost("https://ishtopdim.uz")).toBe("ishtopdim.uz");
    expect(siteHost("https://ishtopdim.uz/")).toBe("ishtopdim.uz");
    expect(siteHost("")).toBeNull();
    expect(siteHost("::")).toBeNull();
  });
});
