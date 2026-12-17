import { beforeEach, describe, expect, it, vi } from "vitest";

const aiJson = vi.fn();
let aiOn = true;
let session: { userId: string; profile: { is_blocked: boolean } } | null = { userId: "u1", profile: { is_blocked: false } };
const ban = vi.fn(async () => false);
vi.mock("server-only", () => ({}));
vi.mock("@/lib/ai/json", () => ({ aiJson: (...a: unknown[]) => aiJson(...a), aiProviderConfigured: () => aiOn }));
vi.mock("@/lib/rate-limit", () => ({ allowRate: vi.fn(async () => true) }));
vi.mock("@/features/auth/session", () => ({ getSession: async () => session }));
vi.mock("@/features/moderation/enforce", () => ({ banIfRuleBlock: (...a: unknown[]) => ban(...(a as [])) }));
vi.mock("@/lib/i18n/server", () => ({ getT: async () => ({ name: (r: { name_uz: string }) => r.name_uz, t: (k: string) => k }) }));
vi.mock("@/lib/reference", () => ({
  getRegions: async () => [{ id: "r1", slug: "tashkent_city" }],
  getDistricts: async () => [{ id: "d1", region_id: "r1" }],
}));
vi.mock("@/features/search/dictionary", () => ({ getSearchDictionary: async () => ({}) }));
vi.mock("@/features/search/understand", async (orig) => {
  const real = await orig<typeof import("@/features/search/understand")>();
  return {
    ...real,
    understandQuery: (q: string) => ({
      region: /chilonzor/i.test(q) ? { id: "r1", slug: "tashkent_city", name_uz: "Toshkent", name_ru: "Ташкент" } : null,
      districts: /chilonzor/i.test(q) ? [{ id: "d1", slug: "chilonzor", name_uz: "Chilonzor", name_ru: "Чиланзар" }] : [],
      experienceMonths: /8 yil/.test(q) ? 96 : null,
    }),
  };
});

const { loadSeed } = await import("./catalog-seed.testkit");
const SEED = loadSeed();
const CATS = [...new Set(SEED.map((s) => s.category))].map((slug) => ({
  id: slug, slug, name_uz: slug, name_ru: slug, name_en: slug, name_oz: slug, icon: "grid", sort_order: 1, is_active: true, group_id: null, licensed: false,
}));
vi.mock("./queries", () => ({ getMasterCategories: async () => CATS }));
vi.mock("./service-search", () => ({ getServiceCatalog: async () => ({ groups: [], services: SEED }) }));

const { draftMasterListing } = await import("./draft-actions");
const TEXT = "8 yildan beri santexnikman, Chilonzorda ishlayman, kran va unitaz o'rnataman, 100 ming so'mdan";

describe("usta e'lonini AI bilan tayyorlash (server)", () => {
  beforeEach(() => {
    aiJson.mockReset();
    ban.mockClear();
    aiOn = true;
    session = { userId: "u1", profile: { is_blocked: false } };
  });

  it("kirmagan foydalanuvchi — yo'q", async () => {
    session = null;
    expect(await draftMasterListing({ text: TEXT, locale: "uz" })).toEqual({ ok: false, error: "not_authenticated" });
  });

  it("AI javobi katalog va matn bilan tekshiriladi; hudud — ma'lumotnomadan", async () => {
    aiJson.mockResolvedValueOnce({
      category: "plumber",
      service_keys: ["plumber.taps", "plumber.toilet", "cleaning.flat"],
      other_services: [],
      title: "Santexnik — kran va unitaz",
      description: "8 yillik tajribali santexnikman. Chilonzorda kran va unitaz o'rnataman, narxi 100 ming so'mdan.",
      experience_years: 8,
      price_from: 100000,
      price_to: 500000,
      work_from: null,
      work_to: null,
      service_area: null,
      first_name: null,
      questions: [{ question: "Chaqiruvga chiqasizmi?", options: ["Uyga borib ishlayman", "Faqat ustaxonada"] }],
    });
    const res = await draftMasterListing({ text: TEXT, locale: "uz" });
    expect(res.ok).toBe(true);
    expect(res.ok && res.data).toMatchObject({
      source: "ai",
      categoryId: "plumber",
      services: ["Kran va smesitel", "Unitaz va rakovina o'rnatish"],
      experienceYears: 8,
      priceFrom: 100000,
      priceTo: null,
      regionId: "r1",
      districtId: "d1",
    });
    // AI'ga katalog beriladi, javob tili — o'zbek (lotin)
    const [, system, user, opts] = aiJson.mock.calls[0]!;
    expect(system).toContain("plumber.taps | Kran va smesitel");
    expect(system).toContain("Uzbek (Latin script)");
    expect(user).toBe(TEXT);
    expect(opts).toMatchObject({ feature: "draft_master" });
  });

  it("AI ishlamasa — lug'at: tur, xizmat va ustaning o'z so'zi tavsifda", async () => {
    aiJson.mockRejectedValueOnce(new Error("timeout"));
    const res = await draftMasterListing({ text: TEXT, locale: "uz" });
    expect(res.ok && res.data).toMatchObject({ source: "dictionary", categoryId: "plumber", experienceYears: 8, regionId: "r1" });
    expect(res.ok && res.data?.description).toBe(TEXT.charAt(0).toUpperCase() + TEXT.slice(1));
  });

  it("taqiqlangan mazmun AI'ga bormaydi", async () => {
    const res = await draftMasterListing({ text: "qurol sotaman arzon narxda, avtomat va o'q bor", locale: "uz" });
    expect(res).toEqual({ ok: false, error: "prohibited" });
    expect(aiJson).not.toHaveBeenCalled();
  });

  it("«Boshqacha yozish»: faqat matn o'zgaradi, yangi raqam qo'shilsa — eskisi qoladi", async () => {
    aiJson.mockResolvedValueOnce({ title: "Tajribali santexnik Chilonzorda", description: "Kran va unitazni sifatli o'rnataman. 8 yillik tajriba, 100 ming so'mdan." });
    const rewrite = { title: "Santexnik", description: "8 yillik tajribali santexnikman, 100 ming so'mdan.", categoryId: null };
    const ok = await draftMasterListing({ text: TEXT, locale: "uz", rewrite });
    expect(ok.ok && ok.data).toMatchObject({ title: "Tajribali santexnik Chilonzorda", description: "Kran va unitazni sifatli o'rnataman. 8 yillik tajriba, 100 ming so'mdan." });

    aiJson.mockResolvedValueOnce({ title: "24/7 santexnik", description: "15 yillik tajriba, 3 yil kafolat beraman, 100 ming so'mdan." });
    const kept = await draftMasterListing({ text: TEXT, locale: "uz", rewrite });
    expect(kept.ok && kept.data).toMatchObject({ title: "Santexnik", description: rewrite.description });
  });

  it("AI sozlanmagan — «Boshqacha yozish» halol xato beradi", async () => {
    aiOn = false;
    expect(await draftMasterListing({ text: TEXT, locale: "uz", rewrite: { title: "a b c", description: "x".repeat(20), categoryId: null } })).toEqual({
      ok: false,
      error: "ai_unavailable",
    });
  });
});
