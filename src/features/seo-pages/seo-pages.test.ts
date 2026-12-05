import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { VacancyCardData } from "@/components/shared/vacancy-card";
import { POPULAR_REGIONS, REGION_IN_SLUGS, regionIn } from "./region-in";
import { LANDINGS, LANDING_BY_ID } from "./landings";
import { ARTICLES, articlePath, readMinutes } from "./articles";
import { articleJsonLd, faqJsonLd, landingText, pickLandingItems, toLocaleUz, uzOnlyAlternates } from "./content";

const ROOT = path.resolve(__dirname, "../../..");

/** 0012_seed_reference.sql dagi hududlar — slug o'zgarsa sarlavha "Toshkentda ish" o'rniga eski shaklga qaytadi */
function seededRegionSlugs(): string[] {
  const sql = fs.readFileSync(path.join(ROOT, "supabase/migrations/0012_seed_reference.sql"), "utf8");
  const block = sql.slice(sql.indexOf("insert into public.regions"), sql.indexOf("on conflict (slug)", sql.indexOf("insert into public.regions")));
  return [...block.matchAll(/\('([a-z_]+)',/g)].map((m) => m[1]!);
}

describe("regionIn — \"qayerda?\" shakli", () => {
  it("bazadagi 14 ta hududning hammasi uchun", () => {
    const seeded = seededRegionSlugs();
    expect(seeded).toHaveLength(14);
    expect([...REGION_IN_SLUGS].sort()).toEqual([...seeded].sort());
  });

  it("4 tilda: uz, oz (kirillcha), ru, en", () => {
    expect(regionIn("tashkent_city", "uz")).toBe("Toshkentda");
    expect(regionIn("tashkent_city", "oz")).toBe("Тошкентда");
    expect(regionIn("tashkent_city", "ru")).toBe("в Ташкенте");
    expect(regionIn("tashkent_city", "en")).toBe("in Tashkent");
    expect(regionIn("fergana", "uz")).toBe("Farg'onada");
    for (const slug of REGION_IN_SLUGS) for (const l of ["uz", "oz", "ru", "en"] as const) expect(regionIn(slug, l)).toBeTruthy();
  });

  it("noma'lum hudud — null (sarlavha eski shaklda qoladi)", () => {
    expect(regionIn("atlantis", "uz")).toBeNull();
    expect(regionIn(null, "uz")).toBeNull();
  });

  it("ommabop hududlar ro'yxatdagi slug'lar", () => {
    for (const slug of POPULAR_REGIONS) expect(REGION_IN_SLUGS).toContain(slug);
  });
});

describe("ommabop qidiruv sahifalari", () => {
  it("manzillar takrorlanmaydi va app/ ichida sahifasi bor", () => {
    expect(new Set(LANDINGS.map((l) => l.path)).size).toBe(LANDINGS.length);
    for (const l of LANDINGS) {
      expect(l.path).toBe(`/${l.id}`);
      expect(LANDING_BY_ID[l.id]).toBe(l);
      expect(fs.existsSync(path.join(ROOT, "src/app", l.id, "page.tsx"))).toBe(true);
    }
  });

  it("har bir tilda matn to'liq: sarlavha, tavsif, kirish, maslahatlar, kamida 3 savol", () => {
    for (const l of LANDINGS) {
      for (const tx of [l.uz, l.ru, l.en]) {
        for (const s of [tx.title, tx.description, tx.h1, tx.tipsTitle, tx.short]) expect(s.trim().length).toBeGreaterThan(2);
        expect(tx.intro.length).toBeGreaterThan(0);
        expect(tx.tips.length).toBeGreaterThanOrEqual(3);
        expect(tx.faq.length).toBeGreaterThanOrEqual(3);
        for (const f of tx.faq) expect(f.q.trim() && f.a.trim()).toBeTruthy();
        // Google <title> ni ~60 belgida kesadi; oxiriga " · Ish topdim" ham qo'shiladi
        expect(tx.title.length).toBeLessThanOrEqual(75);
        expect(tx.description.length).toBeLessThanOrEqual(200);
      }
    }
  });

  it("kirillcha versiya o'zbekchadan avtomatik", () => {
    const l = LANDING_BY_ID["kunlik-ish"];
    expect(landingText(l, "oz").short).toBe("Кунлик иш");
    expect(landingText(l, "ru")).toBe(l.ru);
  });

  it("FAQ JSON-LD: FAQPage, '<' qochiriladi (</script> sahifani buzmasin)", () => {
    const json = faqJsonLd([{ q: "a</script>", a: "b" }]);
    expect(json).not.toContain("</script>");
    const parsed = JSON.parse(json);
    expect(parsed["@type"]).toBe("FAQPage");
    expect(parsed.mainEntity[0].name).toBe("a</script>");
  });
});

describe("kunlik ish ro'yxati", () => {
  const card = (id: string, salary_type: VacancyCardData["salary_type"]) => ({ id, salary_type }) as VacancyCardData;

  it("faqat kunbay haqlilar; hamma e'lon ko'rilgan bo'lsa — aniq son", () => {
    const r = pickLandingItems({ onlyDaily: true }, { items: [card("1", "monthly"), card("2", "daily"), card("3", "daily")], total: 3 });
    expect(r.items.map((v) => v.id)).toEqual(["2", "3"]);
    expect(r.total).toBe(2);
  });

  it("e'lonlar ko'p (hammasi ko'rilmagan) — taxminiy son yozilmaydi", () => {
    const r = pickLandingItems({ onlyDaily: true }, { items: [card("1", "daily")], total: 500 });
    expect(r.total).toBeNull();
  });

  it("boshqa sahifalar: 6 tagacha e'lon va umumiy son; xato — bo'sh", () => {
    const items = Array.from({ length: 8 }, (_, i) => card(String(i), "monthly"));
    expect(pickLandingItems({}, { items, total: 40 })).toMatchObject({ total: 40 });
    expect(pickLandingItems({}, { items, total: 40 }).items).toHaveLength(6);
    expect(pickLandingItems({}, null)).toEqual({ items: [], total: null });
  });
});

describe("maslahatlar (maqolalar)", () => {
  it("5–6+ ta maqola, slug'lar takrorlanmaydi va URL uchun xavfsiz", () => {
    expect(ARTICLES.length).toBeGreaterThanOrEqual(5);
    expect(new Set(ARTICLES.map((a) => a.slug)).size).toBe(ARTICLES.length);
    for (const a of ARTICLES) {
      expect(a.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(articlePath(a.slug)).toBe(`/maslahatlar/${a.slug}`);
      expect(a.published).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("har bir maqola to'liq: sarlavha, tavsif, kamida 3 bo'lim, foydali havolalar", () => {
    for (const a of ARTICLES) {
      expect(a.title.length).toBeLessThanOrEqual(75);
      expect(a.description.length).toBeGreaterThan(60);
      expect(a.description.length).toBeLessThanOrEqual(200);
      expect(a.blocks.filter((b) => "h2" in b).length).toBeGreaterThanOrEqual(3);
      expect(a.related.length).toBeGreaterThan(0);
      for (const id of a.related) expect(id === "students" || id === "post-worker" || id in LANDING_BY_ID).toBe(true);
      expect(readMinutes(a)).toBeGreaterThanOrEqual(1);
    }
  });

  it("o'zbekcha imlo: \"Ish\"dan keyingi so'z gap o'rtasida bosh harf bilan yozilmaydi", () => {
    const text = JSON.stringify(ARTICLES.map((a) => [a.title, a.description, a.h1, a.lead, a.blocks]));
    expect(text).not.toMatch(/(?<![\p{L}'])Ish [A-Z]/u);
  });

  it("kirillcha: matn o'giriladi, slug va havolalar o'zgarmaydi", () => {
    const a = ARTICLES[0]!;
    const oz = toLocaleUz({ h1: a.h1 }, "oz");
    expect(oz.h1).not.toBe(a.h1);
    expect(oz.h1).toMatch(/[А-Яа-яЎўҚқҒғҲҳ]/);
    expect(toLocaleUz({ h1: a.h1 }, "ru").h1).toBe(a.h1);
  });

  it("hreflang: faqat o'zbekcha (lotin/kirill); ruscha interfeysda canonical o'zbekchaga", () => {
    const p = "/maslahatlar/rezyume-yozish";
    expect(uzOnlyAlternates(p, "ru")).toEqual({ canonical: p, languages: { uz: p, "uz-Cyrl": `${p}?lang=oz`, "x-default": p } });
    expect(uzOnlyAlternates(p, "oz").canonical).toBe(`${p}?lang=oz`);
  });

  it("Article JSON-LD", () => {
    const parsed = JSON.parse(articleJsonLd({ title: "T", description: "D", url: "https://x.uz/maslahatlar/a", published: "2026-12-05", base: "https://x.uz/", brand: "Ish topdim" }));
    expect(parsed).toMatchObject({ "@type": "Article", headline: "T", datePublished: "2026-12-05", inLanguage: "uz" });
    expect(parsed.publisher.logo.url).toBe("https://x.uz/icons/icon-512.png");
  });
});
