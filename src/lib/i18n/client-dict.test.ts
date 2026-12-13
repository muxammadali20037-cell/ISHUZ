import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { clientDictPath, clientDictVersion, parseClientDictFile } from "./client-dict";

describe("brauzer lug'ati manzili (HTML ichida emas, alohida keshlanadigan fayl)", () => {
  it("versiya — mazmun xeshi: barqaror, tillar bo'yicha har xil", () => {
    expect(clientDictVersion("uz")).toMatch(/^[0-9a-f]{12}$/);
    expect(clientDictVersion("uz")).toBe(clientDictVersion("uz"));
    expect(clientDictVersion("ru")).not.toBe(clientDictVersion("uz"));
    expect(clientDictPath("oz")).toBe(`/api/i18n/oz-${clientDictVersion("oz")}.json`);
  });

  it("fayl nomi: joriy versiya / eski versiya / noto'g'ri", () => {
    expect(parseClientDictFile(`ru-${clientDictVersion("ru")}.json`)).toEqual({ locale: "ru", current: true, full: false });
    expect(parseClientDictFile("en-000000000000.json")).toEqual({ locale: "en", current: false, full: false });
    // to'liq lug'at (zaxira) — o'z versiyasi bilan
    expect(clientDictPath("uz", true)).toBe(`/api/i18n/uz-${clientDictVersion("uz", true)}-full.json`);
    expect(clientDictVersion("uz", true)).not.toBe(clientDictVersion("uz"));
    expect(parseClientDictFile(`uz-${clientDictVersion("uz", true)}-full.json`)).toEqual({ locale: "uz", current: true, full: true });
    expect(parseClientDictFile("de-000000000000.json")).toBeNull();
    expect(parseClientDictFile("uz.json")).toBeNull();
    expect(parseClientDictFile("../uz-000000000000.json")).toBeNull();
  });
});
