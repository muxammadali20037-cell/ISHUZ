import { beforeEach, describe, expect, it, vi } from "vitest";

const aiJson = vi.fn();
let aiOn = true;
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }) }));
vi.mock("@/lib/ai/json", () => ({ aiJson: (...a: unknown[]) => aiJson(...a), aiProviderConfigured: () => aiOn }));
vi.mock("@/lib/rate-limit", () => ({ allowRate: vi.fn(async () => true) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/supabase/public", () => ({ createPublicClient: () => ({}), REFERENCE_CACHE: {} }));
vi.mock("@/features/search/dictionary", () => ({ getSearchDictionary: async () => ({}) }));
vi.mock("@/features/search/understand", async (orig) => {
  const real = await orig<typeof import("@/features/search/understand")>();
  return {
    ...real,
    // hudud lug'ati: "Chilonzor" → Toshkent shahri, Chilonzor tumani (boshqa joy nomi yo'q)
    understandQuery: (q: string) => ({
      region: /chilonzor/i.test(q) ? { id: "r1", slug: "tashkent_city", name_uz: "Toshkent", name_ru: "Ташкент" } : null,
      districts: /chilonzor/i.test(q) ? [{ id: "d1", slug: "chilonzor", name_uz: "Chilonzor", name_ru: "Чиланзар" }] : [],
    }),
  };
});

const { resolveServiceQuery } = await import("./service-search");
const { loadSeed } = await import("./catalog-seed.testkit");
const SEED = loadSeed();
const CATS = [...new Set(SEED.map((s) => s.category))].map((slug) => ({
  id: slug, slug, name_uz: slug, name_ru: slug, name_en: slug, name_oz: slug, icon: "grid", sort_order: 1, is_active: true, group_id: null, licensed: slug === "health",
}));
const run = (q: string, allowClarify = true) => resolveServiceQuery(q, { categories: CATS, services: SEED, userId: null, allowClarify });
const ai = (v: Record<string, unknown>) =>
  aiJson.mockResolvedValueOnce({ service: null, category: null, problem: null, when: null, urgent: false, requirements: [], region: null, district: null, clarify: null, ...v });

describe("xizmat qidiruvi: lug'at + AI (katalog bilan tekshiriladi)", () => {
  beforeEach(() => {
    aiJson.mockReset();
    aiOn = true;
  });

  it("lug'at aniq topsa — AI chaqirilmaydi (tez va bepul)", async () => {
    const r = await run("printer ta'mirlash");
    expect(aiJson).not.toHaveBeenCalled();
    expect(r).toMatchObject({ source: "dictionary", category: "computer" });
    expect(r.service?.slug).toBe("printer");
  });

  it("lug'at tushunmasa — AI tanlagan xizmat (katalogda bor)", async () => {
    ai({ service: "plumber.leak", problem: "Vannada suv sizib chiqyapti", when: "today", urgent: true, requirements: ["ayol usta"] });
    const r = await run("vannaxonada pol ho'l bo'lib qolyapti nima qilay");
    expect(aiJson).toHaveBeenCalledTimes(1);
    expect(r).toMatchObject({ source: "ai", category: "plumber", problem: "Vannada suv sizib chiqyapti", when: "today", urgent: true, requirements: ["ayol usta"] });
    expect(r.service?.slug).toBe("leak");
  });

  it("AI o'ylab topgan xizmat qabul qilinmaydi (katalogda yo'q)", async () => {
    ai({ service: "plumber.golden_tap", category: "spaceships" });
    const r = await run("kosmik kemaga oltin narsa qo'yish kerak");
    expect(r.service).toBeNull();
    expect(r.category === null || CATS.some((c) => c.slug === r.category)).toBe(true);
    expect(r.category).not.toBe("spaceships");
  });

  it("bir nechta turga mos — bitta aniqlovchi savol (aniq=1 bo'lsa — so'ralmaydi)", async () => {
    const clarify = { question: "Nimani ta'mirlash kerak?", options: ["Kvartira ta'miri", "Maishiy texnika", "Avtomobil", "Kvartira ta'miri"] };
    ai({ category: null, clarify });
    const r = await run("ta'mirlash kerak");
    expect(r.clarify).toEqual({ question: "Nimani ta'mirlash kerak?", options: ["Kvartira ta'miri", "Maishiy texnika", "Avtomobil"] });
    ai({ category: null, clarify });
    expect((await run("ta'mirlash kerak!", false)).clarify).toBeNull();
  });

  it("hudud va tuman AI javobidan ham olinadi", async () => {
    ai({ service: "cleaning.flat", district: "Chilonzor" });
    const r = await run("uyimni yaxshilab tozalab beradigan odam kerak juda");
    expect(r).toMatchObject({ regionSlug: "tashkent_city", districtId: "d1" });
  });

  it("AI ishlamasa — lug'at natijasi bilan davom etadi (qidiruv to'xtamaydi)", async () => {
    aiJson.mockRejectedValueOnce(new Error("timeout"));
    const r = await run("santexnik kerak bugun tezda chilonzorga kelsin iltimos");
    expect(r).toMatchObject({ source: "dictionary", category: "plumber", when: "today", urgent: true, regionSlug: "tashkent_city", districtId: "d1" });
  });

  it("AI sozlanmagan — faqat lug'at", async () => {
    aiOn = false;
    const r = await run("salom qalaysiz");
    expect(aiJson).not.toHaveBeenCalled();
    expect(r).toMatchObject({ source: "none", category: null, service: null, clarify: null });
  });
});
