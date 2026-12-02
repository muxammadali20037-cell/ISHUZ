import { describe, expect, it } from "vitest";
import { maskPhones } from "./mask";

describe("telefon raqamlarni yashirish (rasm va matnlarda)", () => {
  it("9+ raqamli yozuvlar yashiriladi, qolgani o'zgarmaydi", () => {
    expect(maskPhones("Aloqa: +998 90 123-45-67.")).toBe("Aloqa: +••• •• •••-••-••.");
    expect(maskPhones("tel 901234567")).toBe("tel •••••••••");
    expect(maskPhones("5 000 000 – 7 000 000 so'm")).toBe("5 000 000 – 7 000 000 so'm");
    expect(maskPhones("998901234567")).toBe("••••••••••••");
    expect(maskPhones("+7 912 345 67 89")).toBe("+• ••• ••• •• ••");
    expect(maskPhones("2026-12-02 10:00")).toBe("2026-12-02 10:00");
    expect(maskPhones("09:00–18:00, 2/2")).toBe("09:00–18:00, 2/2");
    expect(maskPhones("2026-12-02")).toBe("2026-12-02");
  });
});
