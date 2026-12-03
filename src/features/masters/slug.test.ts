import { describe, expect, it } from "vitest";
import { isMasterSlug, masterSlug, normalizeMasterSlug } from "./slug";

const ID = "decadac4-1111-4222-8333-444455556666";

describe("masterSlug", () => {
  it("lotin, o'zbek kirill va rus sarlavhalar — manzil faqat lotincha (0101)", () => {
    expect(masterSlug("G'isht terish", ID)).toBe("gisht-terish-decadac4");
    expect(masterSlug("Кондиционер устаси", ID)).toBe("konditsioner-ustasi-decadac4");
    expect(masterSlug("Кондиционер ўрнатиш", ID)).toBe("konditsioner-ornatish-decadac4");
    expect(masterSlug("Разнорабочий / грузчик", ID)).toBe("raznorabochiy-gruzchik-decadac4");
    expect(masterSlug("!!!", ID)).toBe("usta-decadac4");
  });
});

describe("isMasterSlug", () => {
  it("yaratilgan har qanday slug sahifada ochiladi; eski kirill manzillar ham qabul qilinadi (yo'naltirish uchun)", () => {
    for (const t of ["G'isht terish", "Кондиционер устаси", "Кондиционер ўрнатиш", "Токар", "Қурувчи ҳамда ғишт терувчи", "Ёғоч", "Razna rabochi"]) {
      expect(isMasterSlug(masterSlug(t, ID))).toBe(true);
    }
    expect(isMasterSlug("кондиционер-устаси-decadac4")).toBe(true);
    expect(isMasterSlug("токар-6d7ca1b2")).toBe(true);
  });
  it("g'alati qiymatlar rad etiladi", () => {
    expect(isMasterSlug("ab")).toBe(false);
    expect(isMasterSlug("a b c")).toBe(false);
    expect(isMasterSlug("abc%5C")).toBe(false);
    expect(isMasterSlug("abc/def")).toBe(false);
    expect(isMasterSlug("ABC-def")).toBe(false);
    expect(isMasterSlug("x".repeat(141))).toBe(false);
  });
});

describe("normalizeMasterSlug", () => {
  it("Next.js foiz-kodlangan parametrni dekodlaydi", () => {
    expect(normalizeMasterSlug(encodeURIComponent("кондиционер-устаси-decadac4"))).toBe("кондиционер-устаси-decadac4");
    expect(normalizeMasterSlug("кондиционер-устаси-decadac4")).toBe("кондиционер-устаси-decadac4");
    expect(normalizeMasterSlug("gisht-terish-7ea4a6c4")).toBe("gisht-terish-7ea4a6c4");
  });
  it("buzuq kodlash va g'alati qiymat — null", () => {
    expect(normalizeMasterSlug("%E0%A4%A")).toBeNull();
    expect(normalizeMasterSlug("abc%5C")).toBeNull();
    expect(normalizeMasterSlug("ab")).toBeNull();
  });
});
