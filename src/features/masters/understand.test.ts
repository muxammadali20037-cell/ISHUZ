import { describe, expect, it } from "vitest";
import { understandMasterQuery } from "./understand";

describe("understandMasterQuery — usta qidiruvi va «Qanday ustasiz?» (ega, 2026-11-23)", () => {
  it.each([
    ["santexnik kerak", "plumber"],
    ["Santexnikman", "plumber"],
    ["сантехник нужен", "plumber"],
    ["konditsioner ustasi kerak", "ac"],
    ["konditsoner", "ac"],
    ["кондиционер", "ac"],
    ["kir yuvish mashinasi tuzataman", "appliance"],
    ["muzlatgich", "appliance"],
    ["tamirlash", "repair"],
    ["ta'mirlash ustasi", "repair"],
    ["remont kvartiry", "repair"],
    ["svarshik", "welder"],
    ["payvandchiman", "welder"],
    ["elektrik", "electric"],
    ["электрик", "electric"],
    ["bo'yoqchi", "painter"],
    ["boyoqchi kerak", "painter"],
    ["quruvchi", "builder"],
    ["g'isht teraman", "builder"],
    ["qulf ochish", "locksmith"],
    ["yuk tashish", "moving"],
    ["грузчик", "moving"],
    ["mebel yig'ish", "furniture"],
    // 0109 — yangi xizmat turlari (ega, 2026-12-16)
    ["orgtexnika printer ustasiman", "computer"],
    ["noutbuk ta'mirlash", "computer"],
    ["kartridj zapravka", "computer"],
    ["ketring xizmati", "catering"],
    ["to'yga osh damlab beraman", "catering"],
    ["gilam yuvish", "cleaning"],
    ["uy tozalash", "cleaning"],
    ["to'yga fotograf", "photo"],
    ["avtomexanik kerak", "auto"],
    ["taksi xizmati", "transport"],
    ["parda tikish", "tailor"],
    ["daraxt butash", "garden"],
    ["hovli tozalash", "garden"],
    ["enaga", "care"],
    ["logotip chizaman", "digital"],
    ["tarjimon", "business"],
    ["tamada", "events"],
    ["manikyur uyga chiqib", "beauty"],
    ["ingliz tili repetitor", "tutor"],
    // 2026-12-23: «Коровул еки супурувчи» «Boshqa xizmatlar»ga tushib, duradgor rasmi bilan chiqqan edi
    ["Коровул еки супурувчи", "cleaning"],
    ["qorovul", "security"],
    ["supuruvchi", "cleaning"],
    ["farrosh", "cleaning"],
  ])("%s → %s", (text, slug) => {
    expect(understandMasterQuery(text).category).toBe(slug);
  });

  it("tushunilmagan so'z — kategoriya yo'q, so'z matn qidiruvi uchun qoladi", () => {
    expect(understandMasterQuery("akvarium baliqlari")).toEqual({ category: null, rest: ["akvarium", "baliqlari"] });
    // «tozalash» — endi xizmat turi (0109): akvarium tozalash ham tozalash xizmati
    expect(understandMasterQuery("akvarium tozalash")).toEqual({ category: "cleaning", rest: ["akvarium"] });
    expect(understandMasterQuery("usta kerak")).toEqual({ category: null, rest: [] });
  });

  it("kategoriya so'zi va ma'nosiz so'zlar matn qidiruviga qo'shilmaydi; qolgani — qoladi", () => {
    expect(understandMasterQuery("santexnik kerak Chilonzor").rest).toEqual(["chilonzor"]);
  });

  it("faqat bazadagi kategoriyalar", () => {
    expect(understandMasterQuery("santexnik", ["ac", "repair"]).category).toBeNull();
  });
});
