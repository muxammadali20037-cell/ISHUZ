import { describe, expect, it } from "vitest";
import { isSkipAnswer, matchRegion, nextPostAsk, optionalPostAsks, parseExperience, parseName, parsePhone, parseSalaryAnswer, postAnswers, postDraftFromForm, withProfession, type PostDraft } from "./post-logic";

const full: PostDraft = {
  profession: { id: "11111111-1111-4111-8111-111111111111", name: "Oshpaz" },
  regionId: "22222222-2222-4222-8222-222222222222",
  districtId: null,
  regions: [],
  firstName: "Botir",
  lastName: "",
  experience: "1_3",
  notes: ["Obed tekin"],
  phone: "+998901234567",
  extras: {},
  said: "",
  gender: "male",
  age: 30,
  salary: 4_000_000,
};

describe("chatda e'lon: kasb, viloyat, telefon, keyin jinsi, yosh, maosh (2026-12-25); qolgani — kartada ixtiyoriy", () => {
  it("kasb → viloyat → (ism, hisobda bo'lmasa) → telefon → jinsi → yosh → maosh → tayyor", () => {
    expect(nextPostAsk({ ...full, profession: null, regionId: null })).toBe("post_profession");
    expect(nextPostAsk({ ...full, regionId: null })).toBe("post_region");
    expect(nextPostAsk({ ...full, firstName: "" })).toBe("post_name");
    expect(nextPostAsk({ ...full, phone: null })).toBe("post_phone");
    // ega (2026-12-25): «nimaga yoshimni, jinsimni, kutilayotgan maoshni so'ramadi» — telefondan keyin so'raladi
    expect(nextPostAsk({ ...full, gender: null, age: null, salary: null })).toBe("post_gender");
    expect(nextPostAsk({ ...full, age: null, salary: null })).toBe("post_age");
    expect(nextPostAsk({ ...full, salary: null })).toBe("post_salary");
    expect(nextPostAsk(full)).toBeNull();
    // «O'tkazib yuborish» — qayta so'ralmaydi
    expect(nextPostAsk({ ...full, gender: null, age: null, salary: null, skipped: ["post_gender", "post_age", "post_salary"] })).toBeNull();
    expect(nextPostAsk({ ...full, gender: null, age: null, skipped: ["post_gender"] })).toBe("post_age");
    // tajriba, izoh — so'ralmaydi (ixtiyoriy)
    expect(nextPostAsk({ ...full, experience: null, notes: null })).toBeNull();
  });
  it("ixtiyoriylari: kasbga xoslari avval, keyin tajriba, jinsi, yosh, maosh, izoh; javob berilgani — ro'yxatda yo'q", () => {
    const driver = { id: full.profession!.id, name: "Haydovchi", extraKeys: ["license", "car"] as ("license" | "car")[] };
    const bare = { ...full, profession: driver, experience: null, notes: null, gender: null, age: null, salary: null };
    expect(optionalPostAsks(bare)).toEqual(["post_license", "post_car", "post_experience", "post_gender", "post_age", "post_salary", "post_note"]);
    expect(optionalPostAsks({ ...bare, extras: { license: "C" }, experience: "1_3", notes: [], salary: 3_000_000 })).toEqual(["post_car", "post_gender", "post_age", "post_note"]);
    expect(optionalPostAsks(full)).toEqual([]);
    // kasbga xos savollar endi majburiy emas
    expect(nextPostAsk({ ...full, profession: driver })).toBeNull();
  });
  it("kasbga xos javoblar gapdan va kasb nomidan olinadi (ega, 2026-11-24); e'longa yoziladi", () => {
    const driver = { id: full.profession!.id, name: "Haydovchi", extraKeys: ["license", "car"] as ("license" | "car")[] };
    const d = { ...full, profession: driver };
    const form = {
      text: "C toifa haydovchiman, mashinam bor",
      profession: driver,
      regionId: null,
      districtId: null,
      regions: [],
      districts: {},
      loggedIn: true,
      firstName: "Botir",
      lastName: "",
    };
    expect(postDraftFromForm(form).extras).toEqual({ license: "C", car: "yes" });
    expect(nextPostAsk(postDraftFromForm(form))).toBe("post_region");
    // kasb keyin o'zgarsa — boshqa kasbning javobi tashlanadi, gapdagisi qayta o'qiladi
    const courier = { id: full.profession!.id, name: "Kuryer", extraKeys: ["transport"] as "transport"[] };
    expect(withProfession({ ...postDraftFromForm(form), said: "velosipedim bor, kuryerman" }, courier).extras).toEqual({ transport: "bike" });
    expect(postAnswers({ ...d, extras: { license: "C", car: "no" } })?.extras).toEqual({ license: "C", car: "no" });
    // kasb nomidan: "Piyoda kuryer" — transport ixtiyoriylar ro'yxatida yo'q (nomdagisi gapdagidan ustun)
    const foot = { id: full.profession!.id, name: "Piyoda kuryer", extraKeys: ["transport"] as "transport"[] };
    expect(withProfession({ ...full, said: "velosipedim bor" }, foot).extras).toEqual({ transport: "foot" });
    expect(optionalPostAsks(withProfession(full, foot))).toEqual([]);
  });
  it("gapda «28 yoshli» bo'lsa — yosh olinadi", () => {
    const form = {
      text: "28 yoshli oshpazman",
      profession: { id: full.profession!.id, name: "Oshpaz" },
      regionId: null,
      districtId: null,
      regions: [],
      districts: {},
      loggedIn: true,
      firstName: "Botir",
      lastName: "",
    };
    expect(postDraftFromForm(form).age).toBe(28);
    expect(postDraftFromForm({ ...form, text: "oshpazman, 5 yil tajriba" }).age).toBeNull();
  });
  it("to'liq bo'lsa — javoblar; tajribasiz ham bo'ladi; telefonsiz — null", () => {
    expect(postAnswers(full)).toEqual({
      professionId: full.profession!.id,
      firstName: "Botir",
      lastName: "",
      regionId: full.regionId,
      districtId: null,
      experience: "1_3",
      phone: "+998901234567",
      phone2: null,
      notes: ["Obed tekin"],
      gender: "male",
      age: 30,
      salary: 4_000_000,
    });
    const skipped: PostDraft["skipped"] = ["post_gender", "post_age", "post_salary"];
    expect(postAnswers({ ...full, experience: null, notes: null, gender: null, age: null, salary: null, skipped })).toMatchObject({
      experience: null,
      notes: [],
      gender: null,
      age: null,
      salary: null,
    });
    // jinsi, yosh, maosh hali so'ralmagan — karta hali yo'q
    expect(postAnswers({ ...full, gender: null })).toBeNull();
    expect(postAnswers({ ...full, phone: null })).toBeNull();
  });
});

describe("maosh va «o'tkazib yuborish» javoblari (2026-12-25)", () => {
  it("maosh", () => {
    expect(parseSalaryAnswer("3 mln")).toEqual({ salary: 3_000_000 });
    expect(parseSalaryAnswer("4 000 000")).toEqual({ salary: 4_000_000 });
    expect(parseSalaryAnswer("5")).toEqual({ salary: 5_000_000 });
    expect(parseSalaryAnswer("800 ming")).toEqual({ salary: 800_000 });
    expect(parseSalaryAnswer("kelishiladi")).toEqual({ negotiable: true });
    expect(parseSalaryAnswer("bilmadim")).toBeNull();
  });
  it("o'tkazib yuborish", () => {
    for (const q of ["yo'q", "Yoq", "kerak emas", "o'tkazib yuborish", "нет", "пропустить", "-"]) expect(isSkipAnswer(q)).toBe(true);
    for (const q of ["erkak", "25", "yoqimli ish", "3 mln"]) expect(isSkipAnswer(q)).toBe(false);
  });
});

describe("telefon yozilganidan", () => {
  it("odatiy yozuvlar", () => {
    expect(parsePhone("90 123 45 67")).toBe("+998901234567");
    expect(parsePhone("901234567")).toBe("+998901234567");
    expect(parsePhone("+998 90 123-45-67")).toBe("+998901234567");
    expect(parsePhone("998901234567")).toBe("+998901234567");
    expect(parsePhone("8 90 123 45 67")).toBe("+998901234567");
  });
  it("to'liq bo'lmasa yoki boshqa narsa — null", () => {
    expect(parsePhone("90 123")).toBeNull();
    expect(parsePhone("telefonim yo'q")).toBeNull();
  });
});

describe("tajriba yozilganidan", () => {
  it("yo'q", () => {
    expect(parseExperience("yo'q")).toBe("none");
    expect(parseExperience("Tajribam yo'q")).toBe("none");
    expect(parseExperience("нет")).toBe("none");
  });
  it("yil va oy", () => {
    expect(parseExperience("6 oy")).toBe("lt1");
    expect(parseExperience("2 yil")).toBe("1_3");
    expect(parseExperience("ikki yil ishlaganman")).toBe("1_3");
    expect(parseExperience("5 yildan ko'p")).toBe("3plus");
    expect(parseExperience("3 года")).toBe("3plus");
    expect(parseExperience("1 year")).toBe("1_3");
  });
  it("tushunilmasa — null", () => {
    expect(parseExperience("bilmadim")).toBeNull();
    expect(parseExperience("")).toBeNull();
  });
});

describe("ism yozilganidan", () => {
  it("ism va familiya, katta harf bilan", () => {
    expect(parseName("botir")).toEqual({ first: "Botir", last: "" });
    expect(parseName("Mening ismim Botir Karimov")).toEqual({ first: "Botir", last: "Karimov" });
    expect(parseName("Меня зовут Алишер")).toEqual({ first: "Алишер", last: "" });
  });
  it("raqam yoki uzun gap — null", () => {
    expect(parseName("90 123 45 67")).toBeNull();
    expect(parseName("men toshkentda oshpaz bo'lib ishlayman")).toBeNull();
    expect(parseName("a")).toBeNull();
  });
});

describe("yozilgan viloyat — tugmalardan biri", () => {
  const regions = [
    { value: "r1", label: "Toshkent shahri" },
    { value: "r2", label: "Toshkent viloyati" },
    { value: "r3", label: "Samarqand" },
  ];
  it("aniq bittasiga mos — o'sha; ikkitasiga mos yoki hech biri — null", () => {
    expect(matchRegion("samarqand", regions)?.value).toBe("r3");
    expect(matchRegion("Toshkent shahri", regions)?.value).toBe("r1");
    expect(matchRegion("toshkent", regions)).toBeNull();
    expect(matchRegion("moskva", regions)).toBeNull();
  });
});
