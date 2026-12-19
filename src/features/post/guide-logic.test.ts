import { describe, expect, it } from "vitest";
import { composeDescription, guideFlow, guideProgress, guideRelevant, nextGuideStep, type GuideStep } from "./guide-logic";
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
const here = { regionId: "r", districtId: null, districtChosen: false, remote: false };
const hereDistrict = { ...here, districtId: "d", districtChosen: true };
const remote = { regionId: null, districtId: null, districtChosen: true, remote: true };
const phone = "+998 90 123 45 67";
const asked = (...s: GuideStep[]) => new Set<GuideStep>(s);

/** hamma javob berilgan qoralama (5/2 — ish vaqti ham so'raladi) */
const full = {
  ...base,
  profession: prof,
  place: hereDistrict,
  salaryFrom: "5000000",
  schedule: "5_2" as const,
  hours: { from: "09:00", to: "18:00" },
  gender: "any" as const,
  age: { min: null, max: null },
  employerType: "person" as const,
  orgName: "Dilnoza",
  phone,
};
const allAsked = asked("profession", "region", "district", "salary", "schedule", "hours", "experience", "gender", "age", "employerType", "orgName", "notes", "phone");

describe("vakansiya: hamma savol bittadan, tartib bilan (ega, 2026-12-19)", () => {
  it("tartib: kasb → kasbga xos → viloyat → tuman → maosh → grafik → ish vaqti → tajriba → jinsi → yosh → kim → nomi → izoh → telefon", () => {
    expect(guideFlow([])).toEqual(["profession", "region", "district", "salary", "schedule", "hours", "experience", "gender", "age", "employerType", "orgName", "notes", "phone"]);
    // kasbga xoslari — darhol kasbdan keyin (keyingi savollarni o'zgartiradi)
    expect(guideFlow(["license", "car"]).slice(0, 4)).toEqual(["profession", "x_license", "x_car", "region"]);
  });

  it("gapda aytilgan javob bo'lsa ham savol baribir ko'rsatiladi (oldindan belgilangan) — tasdiqlanmaguncha o'tilmaydi", () => {
    expect(nextGuideStep(base, asked())).toBe("profession");
    expect(nextGuideStep({ ...base, profession: prof }, asked("profession"))).toBe("region");
    // viloyat va maosh gapda bor, lekin hali ko'rsatilmagan
    expect(nextGuideStep({ ...base, profession: prof, place: here, salaryFrom: "5000000" }, asked("profession"))).toBe("region");
    expect(nextGuideStep({ ...base, profession: prof, place: here }, asked("profession", "region"))).toBe("district");
    expect(nextGuideStep({ ...base, profession: prof, place: hereDistrict }, asked("profession", "region", "district"))).toBe("salary");
    // maosh savoli ko'rsatilgan, lekin javob yo'q — yana shu savol
    expect(nextGuideStep({ ...base, profession: prof, place: hereDistrict }, asked("profession", "region", "district", "salary"))).toBe("salary");
  });

  it("hammasi javob berilgan — tekshirish ekrani (null); telefon noto'g'ri bo'lsa — yana telefon", () => {
    expect(nextGuideStep(full, allAsked)).toBeNull();
    expect(nextGuideStep({ ...full, phone: "+998 90" }, allAsked)).toBe("phone");
    // ish beruvchi turi o'zgardi (kompaniya), nomi yo'q — nomi so'raladi
    expect(nextGuideStep({ ...full, employerType: "company", orgName: "" }, allAsked)).toBe("orgName");
  });

  it("kerak bo'lmagan savol so'ralmaydi: masofaviy — tuman yo'q; smenali — ish vaqti yo'q", () => {
    const r = { ...full, place: remote };
    expect(nextGuideStep(r, asked("profession", "region"))).toBe("salary");
    expect(guideRelevant("district", r, [])).toBe(false);
    expect(guideRelevant("hours", { ...full, schedule: "shift" }, [])).toBe(false);
    expect(guideRelevant("x_format", r, ["format"])).toBe(false);
    expect(guideRelevant("district", { ...base, place: here }, [])).toBe(true);
  });

  it("«3-savol, jami 13 ta»: faqat shu e'lon uchun kerakli savollar sanaladi", () => {
    expect(guideProgress(base, asked())).toEqual({ done: 0, total: 12 });
    expect(guideProgress(full, allAsked)).toEqual({ done: 13, total: 13 });
    expect(guideProgress({ ...full, place: remote }, allAsked).total).toBe(11);
    expect(guideProgress(full, allAsked, ["license"]).total).toBe(14);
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
