import { describe, expect, it } from "vitest";
import { composeDescription, guideProgress, guideRelevant, nextGuideStep, optionalSteps, type GuideStep } from "./guide-logic";
import { EMPTY_PLACE, type VacancyDraft } from "./types";

const base = {
  profession: null,
  custom: null,
  place: EMPTY_PLACE,
  salaryFrom: "",
  salaryTo: "",
  negotiable: false,
  schedule: "" as const,
  employerType: null,
  orgName: "",
  phone: "+998 ",
  description: "",
} satisfies Partial<VacancyDraft>;

const prof = { id: "p", categoryId: "c", trail: [{ id: "p", name_uz: "Oshpaz", name_ru: "Повар", name_en: "Cook" }] };
const none = new Set<GuideStep>();

const here = { regionId: "r", districtId: null, districtChosen: false, remote: false };
const remote = { regionId: null, districtId: null, districtChosen: true, remote: true };
const where = new Set<GuideStep>(["where"]);
const wherePhone = new Set<GuideStep>(["where", "phone"]);
const phone = "+998 90 123 45 67";

describe("AI bilan oson joylash: 3 majburiy qadam (2026-12-16)", () => {
  it("kasb → qayerda va qancha → telefon → tekshirish", () => {
    expect(nextGuideStep(base, none)).toBe("profession");
    expect(nextGuideStep({ ...base, profession: prof }, none)).toBe("where");
    // tanlagan zahoti o'tib ketmaydi — «Davom etish» bilan tasdiqlanadi (gapda aytilgan bo'lsa — asked'da)
    expect(nextGuideStep({ ...base, profession: prof, place: here, salaryFrom: "5000000" }, none)).toBe("where");
    // tuman — ixtiyoriy: viloyat va maosh yetarli
    expect(nextGuideStep({ ...base, profession: prof, place: here, salaryFrom: "5000000" }, where)).toBe("phone");
    expect(nextGuideStep({ ...base, profession: prof, place: here, negotiable: true }, where)).toBe("phone");
    // maosh yo'q — yana shu savol
    expect(nextGuideStep({ ...base, profession: prof, place: here }, where)).toBe("where");
    // masofaviy ish — viloyatsiz ham bo'ladi
    expect(nextGuideStep({ ...base, profession: prof, place: remote, negotiable: true }, where)).toBe("phone");
  });

  it("telefon har doim so'raladi — profildagi raqam ham bir marta tasdiqlanadi", () => {
    const d = { ...base, profession: prof, place: here, negotiable: true, phone };
    expect(nextGuideStep(d, where)).toBe("phone");
    expect(nextGuideStep(d, wherePhone)).toBeNull();
    // tasdiqlangan, lekin raqam noto'g'ri — yana so'raladi
    expect(nextGuideStep({ ...d, phone: "+998 90" }, wherePhone)).toBe("phone");
  });

  it("grafik, jinsi, yosh, tajriba, ish beruvchi, matn — majburiy emas (tekshirish ekranida qo'shiladi)", () => {
    expect(nextGuideStep({ ...base, profession: prof, place: here, negotiable: true, phone }, wherePhone)).toBeNull();
  });

  it("ixtiyoriy savollar ro'yxati: kasbga xoslari avval, keyin umumiylari", () => {
    expect(optionalSteps(["license", "car"]).slice(0, 3)).toEqual(["x_license", "x_car", "schedule"]);
    expect(optionalSteps([])).toContain("notes");
    expect(optionalSteps([])).not.toContain("phone");
    // masofaviy ish — "format" savoli kerak emas, tuman ham
    expect(guideRelevant("x_format", { ...base, place: remote }, ["format"])).toBe(false);
    expect(guideRelevant("district", { ...base, place: remote }, [])).toBe(false);
    expect(guideRelevant("district", { ...base, place: here }, [])).toBe(true);
  });

  it("jarayon: 3 qadamdan nechtasi tayyor", () => {
    expect(guideProgress(base, none)).toEqual({ done: 0, total: 3 });
    expect(guideProgress({ ...base, profession: prof, place: here, negotiable: true }, where)).toEqual({ done: 2, total: 3 });
    expect(guideProgress({ ...base, profession: prof, place: here, negotiable: true, phone }, wherePhone)).toEqual({ done: 3, total: 3 });
  });
});

describe("AI yo'q bo'lsa — e'lon matni javoblardan", () => {
  it("o'z gapi + tanlangan faktlar; hech narsa qo'shilmaydi", () => {
    expect(
      composeDescription({ sentence: "chilonzordagi kafemizga oshpaz kerak, ovqat bilan", need: "Oshpaz kerak.", place: "Ish joyi: Toshkent shahri · Chilonzor.", schedule: null, experience: "Tajriba shart emas." }),
    ).toBe("Chilonzordagi kafemizga oshpaz kerak, ovqat bilan.\nIsh joyi: Toshkent shahri · Chilonzor.\nTajriba shart emas.");
  });

  it("gap juda qisqa (bosilgan misol) — \"Oshpaz kerak.\" bilan boshlanadi", () => {
    expect(composeDescription({ sentence: "Oshpaz kerak", need: "Oshpaz kerak.", place: null, schedule: "Ish vaqti: 2/2.", experience: null })).toBe("Oshpaz kerak.\nIsh vaqti: 2/2.");
  });
});
