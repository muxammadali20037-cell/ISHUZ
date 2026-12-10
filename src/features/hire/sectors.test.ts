import { describe, expect, it } from "vitest";
import { HIRE_SECTORS, hirePostHref, sectorFromSlug } from "./sectors";

describe("/xodim-kerak sohalari", () => {
  it("har soha reklamasi havolasi sohani tanlaydi", () => {
    expect(sectorFromSlug("kafe")).toBe("cafe");
    expect(sectorFromSlug("dokon")).toBe("shop");
    expect(sectorFromSlug("qurilish")).toBe("build");
    expect(sectorFromSlug("sex")).toBe("factory");
    expect(sectorFromSlug("yetkazib-berish")).toBe("delivery");
    expect(sectorFromSlug("xizmat")).toBe("service");
  });

  it("noma'lum yoki ro'yxat qiymat — oddiy sahifa", () => {
    expect(sectorFromSlug("cafe")).toBeNull();
    expect(sectorFromSlug(undefined)).toBeNull();
    expect(sectorFromSlug(["kafe"])).toBeNull();
  });

  it("slug'lar takrorlanmaydi", () => {
    expect(new Set(HIRE_SECTORS.map((s) => s.slug)).size).toBe(HIRE_SECTORS.length);
  });

  it("yozilgan gap bilan joylash sahifasiga", () => {
    expect(hirePostHref("  Kafega ofitsiant kerak  ")).toBe("/post/vacancy?q=Kafega%20ofitsiant%20kerak");
    expect(hirePostHref(" a ")).toBe("/post/vacancy");
    expect(hirePostHref("x".repeat(400))).toBe(`/post/vacancy?q=${"x".repeat(300)}`);
  });
});
