import { describe, expect, it } from "vitest";
import { normalizeText } from "@/features/search/understand";
import {
  classifyAd,
  cleanAdText,
  detectIntent,
  experienceInText,
  emptyFind,
  emptyMaster,
  emptyVacancy,
  emptyWorker,
  nextWorkerStep,
  workerExperienceOf,
  workerSteps,
  masterSteps,
  nextFindStep,
  nextMasterStep,
  nextVacancyStep,
  parseName,
  parseSalaryRange,
  orgInText,
  parseUzPhone,
  phoneInText,
  progressOf,
  salaryInText,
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

describe("tayyor e'lon", () => {
  const AD = `🔥 VAKANSIYA 🔥
«Baraka» do'koniga tajribali sotuvchi kerak!
📍 Manzil: Chilonzor tumani
💰 Oylik: 4 000 000 so'm
⏰ Ish vaqti: 9:00 dan 18:00 gacha
📞 Tel: +998 90 123-45-67
Telegram: @baraka_admin
#vakansiya #sotuvchi`;

  it("turini ajratadi", () => {
    expect(classifyAd(normalizeText(AD))).toBe("hire");
    expect(classifyAd("sotuvchi ishga olinadi tel 901234567")).toBe("hire");
    expect(classifyAd("ish qidiryapman haydovchiman tajribam 5 yil")).toBe("job");
    expect(classifyAd("santexnika xizmatlari kafolat bilan arzon narxda")).toBe("ad");
    expect(classifyAd("salom")).toBeNull();
  });

  it("raqamni topadi", () => {
    expect(phoneInText(AD)).toBe("+998901234567");
    expect(phoneInText("murojaat: 90-123-45-67")).toBe("+998901234567");
    expect(phoneInText("(93) 1234567 ga qo'ng'iroq")).toBe("+998931234567");
    expect(phoneInText("oylik 4 000 000 so'm")).toBeNull();
  });

  it("maoshni topadi", () => {
    expect(salaryInText(AD)).toEqual({ negotiable: false, from: 4_000_000, to: null });
    expect(salaryInText("Ish vaqti 9-18, maosh 3-5 mln")).toEqual({ negotiable: false, from: 3_000_000, to: 5_000_000 });
    expect(salaryInText("Oylik: kelishiladi")).toEqual({ negotiable: true });
    expect(salaryInText("Ish vaqti 9:00 dan 18:00 gacha")).toBeNull();
  });

  it("tajriba talabi", () => {
    expect(experienceInText(AD)).toBe(12);
    expect(experienceInText("Tajriba 2 yildan, maosh 5 mln")).toBe(12);
    expect(experienceInText("tajribasi 3 yildan kam bo'lmagan haydovchi")).toBe(36);
    expect(experienceInText("5 yil tajribaga ega usta kerak")).toBe(36);
    expect(experienceInText("Tajriba shart emas, o'rgatamiz")).toBe(0);
    expect(experienceInText("Требуется продавец с опытом работы")).toBe(12);
    expect(experienceInText("Sotuvchi kerak, oylik 4 mln")).toBeNull();
  });

  it("tashkilot nomi", () => {
    expect(orgInText(AD)).toBe("Baraka");
    expect(orgInText('"Oila" choyxonasiga oshpaz kerak')).toBe("Oila");
    expect(orgInText("Tex Build MChJ ga muhandis kerak")).toBe("Tex Build");
    expect(orgInText("«Juda yaxshi» ish, oylik 5 mln")).toBeNull();
    expect(orgInText("sotuvchi kerak")).toBeNull();
  });

  it("raqam yorlig'i bilan olib tashlanadi", () => {
    expect(cleanAdText("Do'konimizga yigit kerak. Tel 90 111 33 22")).toBe("Do'konimizga yigit kerak.");
    expect(cleanAdText("Murojaat uchun: +998 93 555 44 33\nIsh vaqti 9-18")).toBe("Ish vaqti 9-18");
  });

  it("tavsifni tozalaydi: raqam, havola, @manzil, #teg yo'q", () => {
    const c = cleanAdText(AD);
    expect(c).not.toMatch(/\+998|123-45-67|@baraka|#vakansiya|Telegram:/);
    expect(c).toContain("«Baraka» do'koniga tajribali sotuvchi kerak!");
    expect(c).toContain("⏰ Ish vaqti: 9:00 dan 18:00 gacha");
    expect(c.split("\n")).toHaveLength(5);
  });
});

describe("bot orqali «O'zim haqimda e'lon» (ishchi e'loni)", () => {
  it("kasb → joy → tuman → tajriba → maosh → o'zi haqida → ism → telefon → tekshirish", () => {
    const d = emptyWorker();
    expect(nextWorkerStep(d, withDistricts)).toBe("what");
    Object.assign(d, { professionNodeId: "p", title: "Haydovchi" });
    expect(nextWorkerStep(d, withDistricts)).toBe("region");
    d.regionId = "r";
    expect(nextWorkerStep(d, withDistricts)).toBe("district");
    d.districtChosen = true;
    expect(nextWorkerStep(d, withDistricts)).toBe("experience");
    d.experience = "1_3";
    expect(nextWorkerStep(d, withDistricts)).toBe("salary");
    d.salaryChosen = true;
    expect(nextWorkerStep(d, withDistricts)).toBe("about");
    d.about = "";
    expect(nextWorkerStep(d, withDistricts)).toBe("name");
    Object.assign(d, { firstName: "Anvar", lastName: "" });
    expect(nextWorkerStep(d, withDistricts)).toBe("phone");
    d.phone = "+998901234567";
    expect(nextWorkerStep(d, withDistricts)).toBe("review");
  });

  it("qadamlar soni: ism ma'lum bo'lsa so'ralmaydi, tumansiz hududda tuman yo'q", () => {
    const d = { ...emptyWorker(), regionId: "no-districts" };
    expect(workerSteps(d, withDistricts, false)).toEqual(["what", "region", "experience", "salary", "about", "phone"]);
    expect(workerSteps(emptyWorker(), withDistricts, true)).toHaveLength(8);
  });

  it("e'londagi tajriba → daraja", () => {
    expect(workerExperienceOf(null)).toBeNull();
    expect(workerExperienceOf(0)).toBe("none");
    expect(workerExperienceOf(12)).toBe("1_3");
    expect(workerExperienceOf(36)).toBe("3plus");
  });
});
