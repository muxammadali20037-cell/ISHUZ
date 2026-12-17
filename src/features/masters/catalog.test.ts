import { describe, expect, it } from "vitest";
import { detectWhen, groupByCatalog, matchServices, needsLicense, resolveDictionary, serviceTerms } from "./catalog";
import { understandMasterQuery } from "./understand";
import { loadSeed } from "./catalog-seed.testkit";

const SEED = loadSeed();
const top = (q: string) => matchServices(q, SEED, 3);
const CATS = [...new Set(SEED.map((s) => s.category))].map((slug) => ({ id: slug, slug }));
const resolve = (q: string) => resolveDictionary(q, SEED, CATS, (t, allowed) => understandMasterQuery(t, allowed).category);

describe("xizmatlar katalogi (0111)", () => {
  it("ro'yxat to'liq o'qildi; nomlar 4 tilda va 40 belgigacha (e'londagi xizmat chegarasi)", () => {
    expect(SEED.length).toBeGreaterThanOrEqual(250);
    expect(new Set(SEED.map((s) => s.id)).size).toBe(SEED.length);
    const bad = SEED.filter((s) => [s.name_uz, s.name_ru, s.name_en, s.name_oz].some((n) => !n || n.length < 2 || n.length > 40));
    expect(bad.map((s) => s.id)).toEqual([]);
  });

  it.each([
    ["Kranimdan suv oqyapti", "plumber"],
    ["kranim oqyapti", "plumber"],
    ["printerim qog'oz tortmayapti", "computer.printer"],
    ["printer ta'mirlash", "computer.printer"],
    ["ремонт принтера", "computer.printer"],
    ["kir yuvish mashinam ishlamayapti", "appliance.washer"],
    ["muzlatkichim sovutmayapti", "appliance"],
    ["konditsioner tozalash kerak", "ac.clean"],
    ["gilam yuvish", "cleaning.carpet"],
    ["uyimni tozalash kerak", "cleaning.flat"],
    ["to'yga osh damlash kerak", "catering.plov"],
    ["to'y operatori kerak", "photo.wedding"],
    ["bolamga ingliz tili repetitor", "tutor.english"],
    ["mushugim kasal veterinar", "pets.vet"],
    ["generator ijarasi", "rental.generator"],
    ["uyda tarakan ko'payib ketdi", "security.insects"],
    ["dorixonadan dori olib kelish", "errands.pharmacy"],
    ["balon teshildi yo'lda qoldim", "auto"],
    ["IELTS tayyorlov", "tutor.exams"],
    ["ukol qilish uyga", "health.injection"],
  ])("%s → %s", (q, want) => {
    const r = resolve(q);
    const got = r.service ? `${r.category}.${r.service.slug}` : (r.category ?? "-");
    expect(got.startsWith(want), `${q} → ${got}`).toBe(true);
  });

  it.each([["santexnik kerak"], ["santexnk"], ["сантехник"], ["konditsioner ustasi kerak"]])("tur nomi — tur o'zi, tasodifiy xizmat emas: %s", (q) => {
    const r = resolve(q);
    expect(r.category).not.toBeNull();
    expect(r.service).toBeNull();
  });

  it("umumiy so'z yolg'iz o'zi aniq xizmat emas (\"ta'mirlash kerak\" — tur, xizmat emas)", () => {
    expect(top("ta'mirlash kerak").every((x) => !x.sure)).toBe(true);
    const r = resolve("ta'mirlash kerak");
    expect(r.sure).toBe(false);
    expect(r.category).toBe("repair");
  });

  it("tushunarsiz gap — hech narsa topilmaydi (soxta natija yo'q)", () => {
    expect(top("salom qalaysiz").every((x) => !x.sure)).toBe(true);
    expect(resolve("salom qalaysiz")).toEqual({ service: null, category: null, sure: false });
    expect(top("")).toEqual([]);
  });

  it("qidiruv so'zlari: 4 tildagi nom va sinonimlar, takrorsiz", () => {
    const s = SEED.find((x) => x.id === "plumber.taps")!;
    const terms = serviceTerms(s);
    expect(terms).toContain("kran va smesitel");
    expect(terms).toContain("краны и смесители");
    expect(terms).toContain("kran");
    expect(new Set(terms).size).toBe(terms.length);
  });

  it.each([
    ["santexnik kerak bugun", "today", false],
    ["ertaga kelib qo'ysa", "tomorrow", false],
    ["hozir kerak srochno", "now", true],
    ["tezda elektrik", null, true],
    ["шанба kuni", "week", false],
    ["santexnik", null, false],
  ] as const)("vaqt: %s", (q, when, urgent) => {
    const w = detectWhen(q);
    expect(w.when).toBe(when);
    expect(w.urgent).toBe(urgent);
  });

  it("arzon — narx tartibi", () => {
    expect(detectWhen("arzon santexnik").cheap).toBe(true);
    expect(detectWhen("santexnik").cheap).toBe(false);
  });

  it("tibbiy belgi: tur yoki xizmat litsenziyali bo'lsa", () => {
    expect(needsLicense({ licensed: true }, [], SEED)).toBe(true);
    expect(needsLicense({ licensed: false }, ["Veterinar"], SEED)).toBe(true);
    expect(needsLicense({ licensed: false }, ["It sayr qildirish"], SEED)).toBe(false);
    expect(needsLicense(null, ["Kran va smesitel"], SEED)).toBe(false);
  });

  it("turlar bo'limlarga ajratiladi; bo'limsizi — «Boshqa»da", () => {
    const groups = [
      { id: "g1", slug: "home" },
      { id: "g2", slug: "tech" },
      { id: "g9", slug: "other" },
    ];
    const cats = [
      { slug: "plumber", group_id: "g1" },
      { slug: "x", group_id: null },
      { slug: "computer", group_id: "g2" },
    ];
    const out = groupByCatalog(groups, cats);
    expect(out.map((g) => [g.group.slug, g.items.map((c) => c.slug)])).toEqual([
      ["home", ["plumber"]],
      ["tech", ["computer"]],
      ["other", ["x"]],
    ]);
  });
});
