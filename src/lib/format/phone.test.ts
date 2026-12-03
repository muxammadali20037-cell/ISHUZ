import { describe, expect, it } from "vitest";
import { normalizePhone, phoneInputChange, phoneInputValue } from "./index";

describe("phoneInputValue: telefon maydoniga yozilgan yoki joylangan raqam", () => {
  it("mahalliy raqam (+998 siz) — +998 qo'shiladi, '+90' (Turkiya) bo'lib qolmaydi", () => {
    expect(phoneInputValue("901234567")).toBe("+998 90 123 45 67");
    expect(phoneInputValue("90 123 45 67")).toBe("+998 90 123 45 67");
    expect(phoneInputValue("(90) 123-45-67")).toBe("+998 90 123 45 67");
    expect(normalizePhone(phoneInputValue("901234567"))).toBe("+998901234567");
  });

  it("to'liq raqam: 998… va +998… o'zgarmaydi", () => {
    expect(phoneInputValue("998901234567")).toBe("+998 90 123 45 67");
    expect(phoneInputValue("+998 (90) 123-45-67")).toBe("+998 90 123 45 67");
  });

  it("eski '8 90 …' ko'rinishi", () => {
    expect(phoneInputValue("8 90 123 45 67")).toBe("+998 90 123 45 67");
  });

  it("yozish davomida: tayyor '+998 ' ga raqam qo'shiladi", () => {
    expect(phoneInputValue("+998 9")).toBe("+998 9");
    expect(phoneInputValue("+998 90 12")).toBe("+998 90 12");
    // maydon tozalanib, birinchi raqam yozilsa ham mahalliy deb olinadi
    expect(phoneInputValue("9")).toBe("+998 9");
  });
});

describe("phoneInputChange: o'chirish va ustiga joylash farqlanadi", () => {
  it("backspace — formatlanmaydi (bo'shliq qayta paydo bo'lmaydi)", () => {
    expect(phoneInputChange("+998 90 ", "+998 90 1")).toBe("+998 90 ");
    expect(phoneInputChange("+998 90", "+998 90 ")).toBe("+998 90");
  });
  it("to'liq raqam ustiga qisqaroq ko'rinishda joylash — formatlanadi", () => {
    expect(phoneInputChange("90 123 45 67", "+998 90 123 45 67")).toBe("+998 90 123 45 67");
    expect(phoneInputChange("93 555 11 22", "+998 90 123 45 67")).toBe("+998 93 555 11 22");
  });
});

describe("telHref", () => {
  it("faqat raqam va + qoladi", async () => {
    const { telHref } = await import("./index");
    expect(telHref("+998 99 123-45-67")).toBe("tel:+998991234567");
    expect(telHref("+998991234567")).toBe("tel:+998991234567");
  });
});

/** Yengil versiya (libphonenumber'siz) = libphonenumber natijasi (O'zbekiston raqamlari) */
describe("libphonenumber bilan tenglik", () => {
  const ALPHA = "0123456789+ -()";
  let seed = 12345;
  const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const randomInputs = (count: number, maxLen: number, alphabet = ALPHA) =>
    Array.from({ length: count }, () => Array.from({ length: rnd(maxLen + 1) }, () => alphabet[rnd(alphabet.length)]).join(""));
  const structured: string[] = [];
  for (const pre of ["", "+", "998", "+998", "8", "+998 ", "998 ", "(", "+7", "+90"]) {
    for (const n of ["9", "90", "901", "9012", "90123", "901234", "9012345", "90123456", "901234567", "9012345678", "20", "201234567", "331234567", "711234567", "401234567", "011234567", "121234567", "211234567", "33123", "5512345678"]) {
      structured.push(pre + n, `${pre}${n.slice(0, 2)} ${n.slice(2, 5)}-${n.slice(5)}`);
    }
  }

  it("normalizePhone", async () => {
    const { parsePhoneNumberFromString } = await import("libphonenumber-js");
    const { normalizePhone: light } = await import("./phone");
    const lib = (input: string) => {
      const digits = input.replace(/[^\d+]/g, "");
      const candidate = digits.startsWith("+") ? digits : digits.startsWith("998") ? `+${digits}` : `+998${digits}`;
      const parsed = parsePhoneNumberFromString(candidate, "UZ");
      if (!parsed || !parsed.isValid() || parsed.country !== "UZ") return null;
      return parsed.number;
    };
    const inputs = [...structured, ...randomInputs(20000, 16), ...randomInputs(20000, 14, "0123456789"), ...randomInputs(5000, 14, "+998 0123456789")];
    for (const s of inputs) expect(light(s), JSON.stringify(s)).toBe(lib(s));
  });

  // saytda formatPhoneAsYouType faqat "+" bilan chaqiriladi (phoneInputValue); "+" siz (milliy, "00…") — solishtirilmaydi
  it("formatPhoneAsYouType (\"+998…\" — aynan bir xil; boshqa davlat kodi — guruhlanmaydi)", async () => {
    const { AsYouType } = await import("libphonenumber-js");
    const { formatPhoneAsYouType: light } = await import("./phone");
    const inputs = [...structured, ...randomInputs(20000, 15, "0123456789"), ...randomInputs(20000, 15, "+9980123456789")].map((s) => `+${s.replace(/\D/g, "")}`);
    for (const s of inputs) {
      const want = new AsYouType("UZ").input(s);
      if (s.startsWith("+") && !s.startsWith("+998")) {
        expect(light(s), JSON.stringify(s)).toBe(s);
        continue;
      }
      expect(light(s), JSON.stringify(s)).toBe(want);
    }
  });
});
