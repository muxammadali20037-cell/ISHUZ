import { describe, expect, it } from "vitest";
import { MAX_ITEMS, changelogEntries, clampItems, dailyDedupeKey, isDailyReportTime, pickDailyItems, tashkentDay } from "./daily-changes";

/** Ega (2026-12-12): "har kuni kechki soat 9 da admin botiga nima o'zgartirgan bo'lsak tashlab turish kerak" */
const MD = `# O'zgarishlar jurnali

## 2026-12-12 — Google Jobs: maosh tuzilmasi (Search Console ogohlantirishi)

- tafsilot; "## 2026-01-01 — bu sarlavha emas" (qator boshida emas)

## 2026-12-12 — Nomzodlar ro'yxati: kartada «Bog'lanish» tugmasi

## 2026-12-11 · Kanal taklifi suzib chiqadi (\`feat/channel-float\`)

### 2026-12-11 — kichik sarlavha (hisoblanmaydi)

## 2026-12-11 — Kechki tuzatish

## 2026-11-28 · Haftalik raqamlar hisoboti (\`feat/weekly-report\`)
`;

describe("kunlik o'zgarishlar hisoboti", () => {
  it("Toshkent sanasi va 21:00 dan keyin", () => {
    expect(tashkentDay(new Date("2026-12-12T18:59:00Z"))).toBe("2026-12-12"); // 23:59
    expect(tashkentDay(new Date("2026-12-12T19:00:00Z"))).toBe("2026-12-13"); // 00:00
    expect(tashkentDay(new Date("2026-12-12T16:00:00Z"), -1)).toBe("2026-12-11");
    expect(isDailyReportTime(new Date("2026-12-12T15:59:00Z"))).toBe(false); // 20:59
    expect(isDailyReportTime(new Date("2026-12-12T16:00:00Z"))).toBe(true); // 21:00
    expect(isDailyReportTime(new Date("2026-12-12T03:00:00Z"))).toBe(false); // 08:00
    expect(dailyDedupeKey("p1", "2026-12-12")).toBe("daily_changes:p1:2026-12-12");
  });

  it("CHANGELOG sarlavhalari: sana + matn, (`branch`) olib tashlanadi, ### va matn ichidagilar hisoblanmaydi", () => {
    expect(changelogEntries(MD)).toEqual([
      { day: "2026-12-12", title: "Google Jobs: maosh tuzilmasi (Search Console ogohlantirishi)" },
      { day: "2026-12-12", title: "Nomzodlar ro'yxati: kartada «Bog'lanish» tugmasi" },
      { day: "2026-12-11", title: "Kanal taklifi suzib chiqadi" },
      { day: "2026-12-11", title: "Kechki tuzatish" },
      { day: "2026-11-28", title: "Haftalik raqamlar hisoboti" },
    ]);
  });

  it("bugungilar; kechagi hisobotdan keyin qo'shilgan kechagilar ham; birinchi kun — faqat bugungilar", () => {
    const e = changelogEntries(MD);
    expect(pickDailyItems(e, "2026-12-12", "2026-12-11", null)).toEqual([
      "Google Jobs: maosh tuzilmasi (Search Console ogohlantirishi)",
      "Nomzodlar ro'yxati: kartada «Bog'lanish» tugmasi",
    ]);
    expect(pickDailyItems(e, "2026-12-12", "2026-12-11", ["Kanal taklifi suzib chiqadi"])).toEqual([
      "Google Jobs: maosh tuzilmasi (Search Console ogohlantirishi)",
      "Nomzodlar ro'yxati: kartada «Bog'lanish» tugmasi",
      "Kechki tuzatish",
    ]);
    expect(pickDailyItems(e, "2026-12-13", "2026-12-12", ["Google Jobs: maosh tuzilmasi (Search Console ogohlantirishi)", "Nomzodlar ro'yxati: kartada «Bog'lanish» tugmasi"])).toEqual([]);
  });

  it("Telegram chegarasi: ko'pi bilan MAX_ITEMS ta, uzun sarlavha qisqaradi", () => {
    const many = Array.from({ length: MAX_ITEMS + 3 }, (_, i) => `O'zgarish ${i}`);
    expect(clampItems(many)).toMatchObject({ more: 3 });
    expect(clampItems(many).items).toHaveLength(MAX_ITEMS);
    const long = clampItems(["x".repeat(500)]).items[0]!;
    expect(long.length).toBeLessThanOrEqual(160);
    expect(long.endsWith("…")).toBe(true);
  });
});
