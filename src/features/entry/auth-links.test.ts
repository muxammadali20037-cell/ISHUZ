import { describe, expect, it } from "vitest";
import { phoneLoginHref } from "./auth-links";

describe("telefon orqali kirish manzili", () => {
  it("rol so'ralmaydi (2026-12-01: kirish — bitta oyna) — to'g'ridan-to'g'ri raqam ekrani", () => {
    expect(phoneLoginHref({ next: "/start" })).toBe("/auth/telefon?next=%2Fstart");
  });

  it("e'londa yozilgan raqam saqlanadi", () => {
    expect(phoneLoginHref({ next: "/post/worker?step=2", phone: "+998901234567" })).toBe("/auth/telefon?next=%2Fpost%2Fworker%3Fstep%3D2&phone=%2B998901234567");
  });

  it("admin panelga kirish — ham to'g'ridan-to'g'ri", () => {
    expect(phoneLoginHref({ next: "/admin" })).toBe("/auth/telefon?next=%2Fadmin");
  });
});
