import { describe, expect, it } from "vitest";
import { otherScript } from "./text-fallback-core";

describe("otherScript — so'rovning ikkinchi yozuvi (bo'sh qidiruvda qayta urinish)", () => {
  it("lotin → kirill va kirill → lotin", () => {
    expect(otherScript("psixolog")).toBe("психолог");
    expect(otherScript("Ошпаз")).toBe("oshpaz");
    expect(otherScript("ҳамшира")).toBe("hamshira");
  });
  it("aralash, raqam yoki bo'sh — null", () => {
    expect(otherScript("oshpaz повар")).toBeNull();
    expect(otherScript("2/2")).toBeNull();
    expect(otherScript("  ")).toBeNull();
  });
});
