import { describe, expect, it } from "vitest";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { formatDayMonth, formatPhone, postedDay } from "./core";
import { formatDate } from "./date";

/** Yengil formatPhone libphonenumber bilan bir xil natija beradi (u endi har sahifaga yuklanmaydi) */
describe("formatPhone (libphonenumber'siz)", () => {
  const lib = (p: string) => {
    const parsed = parsePhoneNumberFromString(p, "UZ");
    return parsed ? parsed.formatInternational() : p;
  };
  const prefixes = ["90", "91", "93", "94", "95", "97", "98", "99", "33", "88", "77", "50", "55", "20", "71"];
  it("O'zbekiston raqamlari — har xil yozilishda", () => {
    for (const pre of prefixes) {
      for (const raw of [`+998${pre}1234567`, `998${pre}1234567`, `+998 ${pre} 123-45-67`, `${pre}1234567`, `(${pre}) 123 45 67`]) {
        expect(formatPhone(raw), raw).toBe(lib(raw));
      }
    }
  });
  it("bo'sh — bo'sh; boshqa ko'rinish — o'zgarishsiz", () => {
    expect(formatPhone(null)).toBe("");
    expect(formatPhone("")).toBe("");
    expect(formatPhone("abc")).toBe("abc");
  });
});

describe("postedDay (Toshkent kuni, kutubxonasiz)", () => {
  const now = new Date("2026-12-03T10:00:00Z"); // Toshkentda 15:00
  it("bugun / kecha / undan oldin; yarim tun chegarasi — Toshkent bo'yicha", () => {
    expect(postedDay("2026-12-02T19:00:00Z", now)).toBe("today"); // Toshkent 00:00
    expect(postedDay("2026-12-02T18:59:00Z", now)).toBe("yesterday"); // Toshkent 23:59 (kecha)
    expect(postedDay("2026-12-01T19:00:00Z", now)).toBe("yesterday");
    expect(postedDay("2026-12-01T18:00:00Z", now)).toBe(null);
    expect(postedDay("yaroqsiz", now)).toBe(null);
    expect(postedDay(null, now)).toBe(null);
  });
});

describe("formatDayMonth (date-fns'siz) = formatDate(…, \"d MMM\")", () => {
  it("har oy, har til, Toshkent yarim tuni atrofida", () => {
    for (const locale of ["uz", "oz", "ru", "en"] as const) {
      for (let m = 0; m < 12; m++) {
        for (const iso of [Date.UTC(2026, m, 1, 18, 59), Date.UTC(2026, m, 1, 19, 0), Date.UTC(2026, m, 28, 12)]) {
          const d = new Date(iso);
          expect(formatDayMonth(d, locale), `${locale} ${d.toISOString()}`).toBe(formatDate(d, locale, "d MMM"));
        }
      }
    }
    expect(formatDayMonth(null)).toBe("");
  });
});
