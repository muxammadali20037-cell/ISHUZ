import { describe, expect, it } from "vitest";
import { keepHour, keepYears, ownWords, sanitizeDraft, type AiDraftRaw } from "./draft";

const CATS = [
  { id: "c-plumber", slug: "plumber" },
  { id: "c-tutor", slug: "tutor" },
];
const NAMES: Record<string, string> = { "plumber.taps": "Kran va smesitel", "plumber.toilet": "Unitaz va rakovina o'rnatish", "tutor.english": "Ingliz tili" };
const ctx = {
  categories: CATS,
  serviceName: (c: string, s: string) => NAMES[`${c}.${s}`] ?? null,
  fallbackTitle: (_: string, services: string[]) => services[0] ?? "Santexnik",
};
const raw = (v: Partial<AiDraftRaw>): AiDraftRaw => ({
  category: null, service_keys: [], other_services: [], title: null, description: null, experience_years: null, price_from: null,
  price_to: null, work_from: null, work_to: null, service_area: null, first_name: null, questions: [], ...v,
});

const TEXT = "Ismim Botir, 8 yildan beri santexnikman, Chilonzorda ishlayman, kran va unitaz o'rnataman, 100 ming so'mdan, soat 9 dan 18 gacha";

describe("usta e'loni: AI javobi faqat aytilgan faktlar bilan", () => {
  it("to'g'ri javob — hammasi qabul qilinadi", () => {
    const d = sanitizeDraft(
      raw({
        category: "plumber",
        service_keys: ["plumber.taps", "plumber.toilet", "plumber.taps"],
        title: "Santexnik — kran va unitaz o'rnatish",
        description: "8 yillik tajribaga ega santexnikman. Chilonzorda kran va unitaz o'rnataman. Narxi 100 ming so'mdan.",
        experience_years: 8,
        price_from: 100000,
        work_from: "9:00",
        work_to: "18:00",
        first_name: "Botir",
        questions: [{ question: "Kafolat berasizmi?", options: ["Ishimga kafolat beraman", "Kafolatsiz"] }],
      }),
      TEXT,
      ctx,
    );
    expect(d).toMatchObject({
      categoryId: "c-plumber",
      services: ["Kran va smesitel", "Unitaz va rakovina o'rnatish"],
      title: "Santexnik — kran va unitaz o'rnatish",
      experienceYears: 8,
      priceFrom: 100000,
      workFrom: "09:00",
      workTo: "18:00",
      firstName: "Botir",
    });
    expect(d.questions).toHaveLength(1);
  });

  it("o'ylab topilgan narsalar tashlanadi: tajriba, narx, soat, ism, boshqa turdagi xizmat, yangi raqamli tavsif", () => {
    const d = sanitizeDraft(
      raw({
        category: "plumber",
        service_keys: ["tutor.english", "plumber.nonexistent"],
        title: "Eng zo'r santexnik 24/7",
        description: "15 yillik tajriba, 50 ming so'mdan, kafolat 2 yil.",
        experience_years: 15,
        price_from: 50000,
        work_from: "08:00",
        work_to: "20:00",
        first_name: "Alisher",
        service_area: "Butun Toshkent",
      }),
      "santexnikman, kran ta'mirlayman",
      ctx,
    );
    expect(d.services).toEqual([]);
    expect(d.experienceYears).toBeNull();
    expect(d.priceFrom).toBeNull();
    expect(d.workFrom).toBeNull();
    expect(d.firstName).toBeNull();
    expect(d.serviceArea).toBeNull();
    // yangi raqamli sarlavha/tavsif — qabul qilinmaydi: sarlavha — tur nomi, tavsif — ustaning o'z so'zi
    expect(d.title).toBe("Santexnik");
    expect(d.description).toBe("Santexnikman, kran ta'mirlayman");
  });

  it("katalogda yo'q tur — tur yo'q (usta ro'yxatdan tanlaydi)", () => {
    expect(sanitizeDraft(raw({ category: "spaceships", title: "Kosmik usta" }), "kosmik kema ta'mirlayman", ctx).categoryId).toBeNull();
  });

  it("katalogda yo'q, lekin usta aytgan xizmat — qo'shiladi (faqat matnda bo'lsa)", () => {
    const d = sanitizeDraft(raw({ category: "plumber", other_services: ["hammom quvurlari", "basseyn qurish"] }), "santexnik, hammom quvurlari bilan ishlayman", ctx);
    expect(d.services).toEqual(["Hammom quvurlari"]);
  });

  it("taqiqlangan mazmunli savol va variantlar tashlanadi", () => {
    const d = sanitizeDraft(
      raw({ category: "tutor", questions: [{ question: "Qanday dars berasiz?", options: ["Online ham dars beraman", "Faqat oflayn"] }, { question: "x", options: ["a"] }] }),
      "ingliz tili o'qitaman",
      ctx,
    );
    expect(d.questions).toEqual([{ question: "Qanday dars berasiz?", options: ["Online ham dars beraman", "Faqat oflayn"] }]);
  });

  it("yordamchilar: soat, yil, o'z so'zi", () => {
    expect(keepHour("9:00", "9 dan 18 gacha")).toBe("09:00");
    expect(keepHour("25:00", "25")).toBeNull();
    expect(keepHour("08:00", "ertalabdan")).toBeNull();
    expect(keepYears(8, "8 yildan beri ishlayman")).toBe(8);
    expect(keepYears(8, "8 ta kran o'rnatdim")).toBeNull();
    expect(ownWords("  santexnikman,   kran   ")).toBe("Santexnikman, kran");
  });
});
