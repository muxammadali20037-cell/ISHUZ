import { describe, expect, it } from "vitest";
import { barHeights, shortDay, weekStarts } from "./model";

describe("open-stats: haftalar va diagramma", () => {
  it("haftalar Toshkent vaqti bilan dushanbadan boshlanadi, eskisidan yangisiga", () => {
    // 2026-12-26 shanba, 11:00 Toshkent (06:00 UTC) → joriy hafta 2026-12-21 dushanba 00:00 Toshkent = 12-20 19:00 UTC
    const w = weekStarts(new Date("2026-12-26T06:00:00Z"), 3);
    expect(w.map((x) => x.from)).toEqual(["2026-12-06T19:00:00.000Z", "2026-12-13T19:00:00.000Z", "2026-12-20T19:00:00.000Z"]);
    expect(w[2]!.to).toBe("2026-12-27T19:00:00.000Z");
  });

  it("yakshanba kechasi Toshkentda dushanba bo'lib qolsa — yangi hafta", () => {
    // 2026-12-27 20:00 UTC = 12-28 dushanba 01:00 Toshkent
    expect(weekStarts(new Date("2026-12-27T20:00:00Z"), 1)[0]!.from).toBe("2026-12-27T19:00:00.000Z");
  });

  it("ustun balandligi eng kattasiga nisbatan; kichik son ham ko'rinadi, null va 0 — bo'sh", () => {
    expect(barHeights([0, 1, 50, 100, null])).toEqual([0, 4, 50, 100, 0]);
    expect(barHeights([null, 0])).toEqual([0, 0]);
  });

  it("qisqa sana Toshkent vaqti bilan: dushanba 00:00 = yakshanba 19:00 UTC", () => {
    expect(shortDay("2026-12-20T19:00:00.000Z")).toBe("21.12");
    expect(shortDay("2026-11-01T19:00:00.000Z")).toBe("02.11");
  });
});
