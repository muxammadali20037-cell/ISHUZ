import { describe, expect, it } from "vitest";
import { govEducation, govHost, govListHref, govSource, govSourceUrl, govTitle, isBoilerplate, parseGovListParams, prettyOrg } from "./format";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fetcher = require("../../../scripts/gov-sync/fetcher.cjs") as {
  listItem: (v: Record<string, unknown>) => Record<string, unknown>;
  detailItem: (id: number, d: Record<string, unknown>) => Record<string, unknown>;
};

describe("prettyOrg", () => {
  it("KATTA harfli nomni bosh harfli qiladi, qisqartmalar qoladi", () => {
    expect(prettyOrg('"TOSHKENT SHAHAR VETERINARIYA VA CHORVACHILIKNI RIVOJLANTIRISH BOSHQARMASI"')).toBe(
      '"Toshkent Shahar Veterinariya Va Chorvachilikni Rivojlantirish Boshqarmasi"',
    );
    expect(prettyOrg('"SILK WAY KATTAKURGAN" MCHJ')).toBe('"Silk Way Kattakurgan" MCHJ');
    expect(prettyOrg("\"O'ZBEKISTON TEMIR YO'LLARI\" AJ")).toBe("\"O'zbekiston Temir Yo'llari\" AJ");
  });
  it("aralash harfli nom o'zgarmaydi", () => {
    expect(prettyOrg("3-son maktab")).toBe("3-son maktab");
    expect(prettyOrg("Anor Bank")).toBe("Anor Bank");
  });
});

describe("govEducation", () => {
  it("ish.mehnat.uz kodlari", () => {
    expect(govEducation("В/О")).toBe("higher");
    expect(govEducation("ССПО")).toBe("secondary_special");
    expect(govEducation("Н/Т")).toBe("none");
    expect(govEducation("boshqa")).toBeNull();
    expect(govEducation(null)).toBeNull();
  });
});

describe("govTitle", () => {
  const row = {
    title: "Yordamchi ishchi",
    title_ru: "Подсобный рабочий",
    title_orig: "Ёрдамчи ишчи",
  };
  it("tilga qarab", () => {
    expect(govTitle(row, "uz")).toBe("Yordamchi ishchi");
    expect(govTitle(row, "ru")).toBe("Подсобный рабочий");
    expect(govTitle(row, "oz")).toBe("Ёрдамчи ишчи");
    expect(govTitle({ ...row, title_ru: null }, "ru")).toBe("Yordamchi ishchi");
  });
});

describe("isBoilerplate", () => {
  it("bir xil andoza matn", () => {
    expect(isBoilerplate("O‘rnatilgan lavozim yo‘riqnomasi talablarini bajarish")).toBe(true);
    expect(isBoilerplate("Ahamiyatsiz")).toBe(true);
    expect(isBoilerplate("Rus tilini mukammal bilish")).toBe(false);
  });
});

describe("govListHref / parseGovListParams", () => {
  it("bir-biriga mos", () => {
    const node = "0b5f6a2e-1111-4c4c-9d9d-123456789abc";
    const href = govListHref({
      nodeId: node,
      region: "tashkent_city",
      page: 2,
    });
    expect(href).toBe(`/davlat-vakansiyalar?p=${node}&region=tashkent_city&page=2`);
    const sp = Object.fromEntries(new URL(`https://x${href}`).searchParams);
    expect(parseGovListParams(sp)).toEqual({
      nodeId: node,
      q: "",
      region: "tashkent_city",
      districtId: null,
      page: 2,
    });
  });
  it("noto'g'ri qiymatlar tashlanadi", () => {
    expect(parseGovListParams({ p: "x", region: "A B", district: "1", page: "-3" })).toEqual({ nodeId: null, q: "", region: null, districtId: null, page: 1 });
  });
  it("manba havolasi", () => {
    expect(govSourceUrl(198699807)).toBe("https://ish.mehnat.uz/vacancies/198699807");
    expect(govSourceUrl(154082, "osonish")).toBe("https://osonish.uz/vacancies/154082");
    expect(govSourceUrl(165062, "davxizmat")).toBe("https://vacancy.gov.uz/hrm-vacancy-detail/165062");
    expect(govSource("davxizmat")).toBe("davxizmat");
    expect(govSource("boshqa")).toBe("mehnat");
    expect(govSource(null)).toBe("mehnat");
    expect(govHost("osonish")).toBe("osonish.uz");
  });
});

describe("fetcher: faqat ruxsat etilgan maydonlar yuboriladi", () => {
  it("ro'yxat qatori", () => {
    const out = fetcher.listItem({
      id: 1,
      position_name: "Ҳайдовчи",
      company_name: "X",
      company_tin: "1",
      company_soato_code7: "1726262",
      position_salary: "1.00",
      date_start: "2026-12-25",
      phones: ["+998901234567"],
    });
    expect(Object.keys(out).sort()).toEqual(["c", "d", "id", "p", "rate", "s7", "sal", "t", "tin", "tr"]);
    expect(out).toMatchObject({ c: "X", tin: "1", p: 0 });
  });
  it("yakka tartibdagi tadbirkor: ismi va JShShIR yuborilmaydi", () => {
    const out = fetcher.listItem({
      id: 2,
      position_name: "Ошпаз",
      company_name: "ISM FAMILIYA O'G'LI",
      company_tin: "33101861380013",
      company_soato_code7: "1703227",
    });
    expect(out).toMatchObject({ c: "", tin: "", p: 1 });
    expect(JSON.stringify(out)).not.toMatch(/FAMILIYA|33101861380013/);
  });
  it("batafsil: vakansiya aloqa raqami bor; email, rahbar ismi, reyestr raqami yo'q", () => {
    const out = fetcher.detailItem(5, {
      position_duties: "a",
      phones: ["+998901234567"],
      emails: ["a@b.uz"],
      company: { data: { HEAD_NM: "Ism Familiya", PHONE: "+998" } },
      additional_info: {
        work_exparence: 2,
        forigen_languages: ["ru", "uz"],
        min_education: "В/О",
      },
      district: { name_uz_ln: "Chinoz tumani" },
      hide_salary: true,
    });
    const { phones, ...rest } = out as { phones: string[] };
    expect(phones).toEqual(["+998901234567"]);
    expect(JSON.stringify(rest)).not.toMatch(/998|@|Familiya/);
    expect(out).toMatchObject({
      id: 5,
      duties: "a",
      experience: "2",
      languages: "ru, uz",
      education: "В/О",
      district: "Chinoz tumani",
      hide_salary: "true",
    });
  });
});
