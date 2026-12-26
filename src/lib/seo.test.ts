import { describe, expect, it } from "vitest";
import { localeAlternates, sitemapLanguages, sitemapUrl, withLang } from "./seo";

describe("seo", () => {
  it("withLang", () => {
    expect(withLang("/jobs", "uz")).toBe("/jobs");
    expect(withLang("/jobs", "ru")).toBe("/jobs?lang=ru");
    expect(withLang("/jobs?category=sales", "ru")).toBe("/jobs?category=sales&lang=ru");
  });
  it("localeAlternates", () => {
    expect(localeAlternates("/", "ru")).toEqual({ canonical: "/?lang=ru", languages: { uz: "/", "uz-Cyrl": "/?lang=oz", ru: "/?lang=ru", en: "/?lang=en", "x-default": "/" } });
    expect(withLang("/jobs", "en")).toBe("/jobs?lang=en");
    expect(localeAlternates("/jobs/x", "uz").canonical).toBe("/jobs/x");
  });
});

describe("sitemapUrl (XML uchun xavfsiz manzil)", () => {
  it("& — &amp; (aks holda Google butun sitemap'ni rad etadi); kirillcha slug — foiz-kodlangan", () => {
    expect(sitemapUrl("https://ishtopdim.uz/jobs?category=it&lang=ru")).toBe("https://ishtopdim.uz/jobs?category=it&amp;lang=ru");
    expect(sitemapUrl("https://ishtopdim.uz/jobs/ҳамшира-toshkent-4dea0a")).toBe("https://ishtopdim.uz/jobs/%D2%B3%D0%B0%D0%BC%D1%88%D0%B8%D1%80%D0%B0-toshkent-4dea0a");
    expect(sitemapUrl("https://ishtopdim.uz/")).toBe("https://ishtopdim.uz/");
    expect(sitemapUrl("https://ishtopdim.uz/about?lang=en")).toBe("https://ishtopdim.uz/about?lang=en");
  });
});


describe("sitemapLanguages (hreflang, kirill versiya bilan)", () => {
  it("lotin — asosiy, kirill ?lang=oz, ruscha va inglizcha", () => {
    expect(sitemapLanguages("https://ishtopdim.uz/kunlik-ish")).toEqual({
      uz: "https://ishtopdim.uz/kunlik-ish",
      "uz-Cyrl": "https://ishtopdim.uz/kunlik-ish?lang=oz",
      ru: "https://ishtopdim.uz/kunlik-ish?lang=ru",
      en: "https://ishtopdim.uz/kunlik-ish?lang=en",
    });
    expect(sitemapLanguages("https://ishtopdim.uz/ustalar/qidiruv?k=plumber")["uz-Cyrl"]).toBe("https://ishtopdim.uz/ustalar/qidiruv?k=plumber&lang=oz");
  });
});
