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

describe("formatRelative (date-fns'siz) = formatDistanceToNowStrict(…, { addSuffix: true })", () => {
  it("o'tgan va kelasi vaqt, chegaralar atrofida, har til", async () => {
    const { formatDistanceToNowStrict } = await import("date-fns");
    const { enUS, ru, uz, uzCyrl } = await import("date-fns/locale");
    const { formatRelative } = await import("./core");
    const L = { uz, oz: uzCyrl, ru, en: enUS } as const;
    const now = Date.UTC(2026, 11, 3, 10, 0, 0);
    const M = 60_000;
    const deltas: number[] = [];
    for (let m = 1; m <= 130; m++) deltas.push(m * M, m * M - 29_000, m * M + 31_000);
    for (let h = 1; h <= 30; h++) deltas.push(h * 60 * M, h * 60 * M - 29 * M, h * 60 * M + 31 * M);
    for (let d = 1; d <= 800; d += 1) deltas.push(d * 1440 * M, d * 1440 * M + 719 * M, d * 1440 * M - 721 * M);
    let seed = 7;
    for (let i = 0; i < 400; i++) deltas.push(((seed = (seed * 48271) % 2147483647) % (3 * 365 * 1440)) * M + 61_000);
    const realNow = Date.now;
    Date.now = () => now;
    try {
      for (const locale of ["uz", "oz", "ru", "en"] as const) {
        for (const delta of deltas) {
          for (const sign of [-1, 1]) {
            const d = new Date(now + sign * delta);
            // bir daqiqagacha — "hozirgina" (avvalgi formatRelative ham shunday edi)
            if (delta < 60_000) continue;
            const want = formatDistanceToNowStrict(d, { addSuffix: true, locale: L[locale] });
            expect(formatRelative(d, locale, now), `${locale} ${sign * delta}`).toBe(want);
          }
        }
      }
    } finally {
      Date.now = realNow;
    }
    expect(formatRelative(new Date(now - 30_000), "uz", now)).toBe("hozirgina");
    expect(formatRelative(null)).toBe("");
  });
});
