import { describe, expect, it } from "vitest";
import {
  detectIntent,
  emptyFind,
  emptyMaster,
  emptyVacancy,
  masterSteps,
  nextFindStep,
  nextMasterStep,
  nextVacancyStep,
  parseName,
  parseSalaryRange,
  parseUzPhone,
  progressOf,
  vacancySteps,
} from "./post-flow";

const withDistricts = (id: string) => id !== "no-districts";

describe("bot orqali vakansiya: keyingi savol — birinchi javobsiz savol (ega: «odamlar qochmasin»)", () => {
  it("bo'sh qoralama: kasb → joy → tuman → maosh → ish haqida → kim → telefon → tekshirish", () => {
    const d = emptyVacancy();
    expect(nextVacancyStep(d, withDistricts)).toBe("what");
    d.professionNodeId = "p";
    d.title = "Sotuvchi";
    expect(nextVacancyStep(d, withDistricts)).toBe("region");
    d.regionId = "r";
    expect(nextVacancyStep(d, withDistricts)).toBe("district");
    d.districtChosen = true;
    expect(nextVacancyStep(d, withDistricts)).toBe("salary");
    d.negotiable = false;
    d.salaryFrom = 3_000_000;
    expect(nextVacancyStep(d, withDistricts)).toBe("about");
    d.description = "";
    expect(nextVacancyStep(d, withDistricts)).toBe("who");
    d.employerType = "company";
    expect(nextVacancyStep(d, withDistricts)).toBe("org");
    d.orgName = "Baraka do'koni";
    expect(nextVacancyStep(d, withDistricts)).toBe("phone");
    d.phone = "+998901234567";
    expect(nextVacancyStep(d, withDistricts)).toBe("review");
  });

  it("birinchi gapda aytilgani qayta so'ralmaydi; tumani yo'q hududda tuman so'ralmaydi; shaxs — tashkilot nomi so'ralmaydi", () => {
    const d = { ...emptyVacancy(), professionNodeId: "p", regionId: "no-districts", negotiable: true, employerType: "person" as const, orgName: "Dilnoza Karimova", phone: "+998901234567" };
    expect(nextVacancyStep(d, withDistricts)).toBe("about");
    expect(vacancySteps(d, withDistricts)).toEqual(["what", "region", "salary", "about", "who", "phone"]);
  });

  it("ro'yxatda yo'q kasb — soha so'raladi", () => {
    const d = { ...emptyVacancy(), custom: { text: "Kalyanchi", categoryId: null as string | null } };
    expect(nextVacancyStep(d, withDistricts)).toBe("category");
    d.custom.categoryId = "c";
    expect(nextVacancyStep(d, withDistricts)).toBe("region");
    expect(vacancySteps(d, withDistricts).slice(0, 3)).toEqual(["what", "category", "region"]);
  });

  it("«2/6» — joriy savol raqami va jami", () => {
    const steps = vacancySteps(emptyVacancy(), withDistricts);
    expect(progressOf(steps, "what")).toEqual({ n: 1, total: steps.length });
    expect(progressOf(steps, "phone")).toEqual({ n: steps.length, total: steps.length });
  });
});

describe("bot orqali xizmat e'loni va xizmat qidirish", () => {
  it("usta: xizmat → (soha) → joy → tuman → ism → telefon; Telegram'dagi ism bo'lsa — ism so'ralmaydi", () => {
    const d = emptyMaster();
    expect(nextMasterStep(d, withDistricts)).toBe("what");
    d.service = "Kran almashtirish";
    expect(nextMasterStep(d, withDistricts)).toBe("category");
    d.categoryId = "plumber";
    expect(nextMasterStep(d, withDistricts)).toBe("region");
    d.regionId = "r";
    d.districtChosen = true;
    expect(nextMasterStep(d, withDistricts)).toBe("name");
    d.firstName = "Anvar";
    expect(nextMasterStep(d, withDistricts)).toBe("phone");
    d.phone = "+998901234567";
    expect(nextMasterStep(d, withDistricts)).toBe("review");
    expect(masterSteps(d, withDistricts, false)).toEqual(["what", "region", "district", "phone"]);
  });

  it("qidirish: nima kerak → qayerda → natijalar", () => {
    const d = emptyFind();
    expect(nextFindStep(d)).toBe("what");
    d.categorySlug = "plumber";
    expect(nextFindStep(d)).toBe("region");
    d.regionChosen = true;
    expect(nextFindStep(d)).toBe("results");
  });
});

describe("matnni tushunish", () => {
  it("maosh: mln, oraliq, so'mda, ming, kelishiladi; tushunilmasa — null", () => {
    expect(parseSalaryRange("4 mln")).toEqual({ negotiable: false, from: 4_000_000, to: null });
    expect(parseSalaryRange("3-5 mln so'm")).toEqual({ negotiable: false, from: 3_000_000, to: 5_000_000 });
    expect(parseSalaryRange("4 000 000")).toEqual({ negotiable: false, from: 4_000_000, to: null });
    expect(parseSalaryRange("4.5m")).toEqual({ negotiable: false, from: 4_500_000, to: null });
    expect(parseSalaryRange("800 ming")).toEqual({ negotiable: false, from: 800_000, to: null });
    expect(parseSalaryRange("6-4")).toEqual({ negotiable: false, from: 4_000_000, to: 6_000_000 });
    expect(parseSalaryRange("3 млн")).toEqual({ negotiable: false, from: 3_000_000, to: null });
    expect(parseSalaryRange("Kelishiladi")).toEqual({ negotiable: true });
    expect(parseSalaryRange("договорная")).toEqual({ negotiable: true });
    expect(parseSalaryRange("yaxshi")).toBeNull();
    expect(parseSalaryRange("50 so'm")).toBeNull();
  });

  it("telefon: +998 va 9 raqam (bo'shliq, chiziqcha, 998 siz)", () => {
    expect(parseUzPhone("+998 77 455 80 45")).toBe("+998774558045");
    expect(parseUzPhone("90-123-45-67")).toBe("+998901234567");
    expect(parseUzPhone("998901234567")).toBe("+998901234567");
    expect(parseUzPhone("+9984558045")).toBeNull();
    expect(parseUzPhone("12345")).toBeNull();
  });

  it("ism: bosh harf, familiya ixtiyoriy; raqam va uzun gap — null", () => {
    expect(parseName("anvar karimov")).toEqual({ first: "Anvar", last: "Karimov" });
    expect(parseName("Dilnoza")).toEqual({ first: "Dilnoza", last: "" });
    expect(parseName("12345")).toBeNull();
    expect(parseName("men har kuni ertalabdan kechgacha ishlayman")).toBeNull();
  });

  it("birinchi gapdan niyat (normallashtirilgan matn)", () => {
    expect(detectIntent("chilonzorda sotuvchi kerak ishchi kerak")).toBe("hire");
    expect(detectIntent("ish kerak qorovul")).toBe("job");
    expect(detectIntent("ishchu rabotu")).toBe("job");
    expect(detectIntent("santexnik usta kerak")).toBe("find");
    expect(detectIntent("xizmat ko'rsataman konditsioner")).toBe("ad");
    expect(detectIntent("salom")).toBeNull();
    // «kasb + kerak»: usta kasbi — usta qidirish, boshqasi — ishchi qidirish
    expect(detectIntent("yunusobodda oshpaz kerak 5 mln")).toBe("hire");
    expect(detectIntent("santexnik kerak chilonzorga")).toBe("find");
    expect(detectIntent("trebuetsya prodavets")).toBe("hire");
  });
});
