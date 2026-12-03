import { describe, expect, it } from "vitest";
import { slugifyLatin, slugTranslit } from "./slug-latin";

describe("manzil uchun lotin (bazadagi slug_translit bilan bir xil)", () => {
  it("o'zbek va rus kirill", () => {
    expect(slugifyLatin("Ҳамшира")).toBe("hamshira");
    expect(slugifyLatin("Бошланғич синф ўқитувчиси")).toBe("boshlangich-sinf-oqituvchisi");
    expect(slugifyLatin("Кончи (шахтёр)")).toBe("konchi-shaxtyor");
    expect(slugifyLatin("Щётка, цех, объект, жилет")).toBe("shyotka-tsex-obekt-jilet");
  });
  it("lotin: tutuq belgisi olib tashlanadi, urg'u yo'qoladi", () => {
    expect(slugifyLatin("O'qituvchi — g'isht")).toBe("oqituvchi-gisht");
    expect(slugifyLatin("Kassir-konsultant INDEX")).toBe("kassir-konsultant-index");
    expect(slugifyLatin("Café")).toBe("cafe");
    expect(slugTranslit("Ўзбек")).toBe("ozbek");
  });
});
