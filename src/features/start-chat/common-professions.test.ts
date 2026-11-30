import { describe, expect, it } from "vitest";
import { COMMON_PROFESSIONS, byCommonness } from "./common-professions";

describe("ommabop kasblar tartibi (ma'lumot kam bo'lganda)", () => {
  it("ko'p uchraydigan ishlar birinchi, kam uchraydiganlar — keyin, alifbo bo'yicha", () => {
    const nodes = ["Konchi (shaxtyor)", "Optik tola montajchisi", "Haydovchi", "Zargar", "Sotuvchi", "Kassir"].map((name_uz) => ({ name_uz }));
    expect(nodes.sort(byCommonness).map((n) => n.name_uz)).toEqual(["Sotuvchi", "Haydovchi", "Kassir", "Konchi (shaxtyor)", "Optik tola montajchisi", "Zargar"]);
  });

  it("ro'yxatda takror yo'q va 30 tadan oshmaydi (chatdagi tugmalar soni)", () => {
    expect(new Set(COMMON_PROFESSIONS).size).toBe(COMMON_PROFESSIONS.length);
    expect(COMMON_PROFESSIONS.length).toBeLessThanOrEqual(30);
  });
});
