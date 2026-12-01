import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/i18n/server", () => ({ getT: async () => ({ t: (k: string) => k }) }));
vi.mock("@/lib/env", () => ({ getServerEnv: () => ({ APP_URL: "https://ishtopdim.uz" }) }));

describe("siteJsonLd", () => {
  it("WebSite: nom «Ish topdim», muqobil nomlar, url — bosh sahifa (oxirida /); Organization: logotip 512", async () => {
    const { siteJsonLd } = await import("./site-jsonld");
    const [site, org] = JSON.parse(siteJsonLd({ base: "https://ishtopdim.uz", description: "d", sameAs: ["https://t.me/ish_topdim_uz"] }));
    expect(site).toMatchObject({ "@type": "WebSite", name: "Ish topdim", url: "https://ishtopdim.uz/" });
    expect(site.alternateName).toContain("ishtopdim.uz");
    expect(org).toMatchObject({ "@type": "Organization", name: "Ish topdim", url: "https://ishtopdim.uz/", sameAs: ["https://t.me/ish_topdim_uz"] });
    expect(org.logo).toEqual({ "@type": "ImageObject", url: "https://ishtopdim.uz/icons/icon-512.png", width: 512, height: 512 });
  });

  it("matndagi < belgisi skriptni yopolmaydi", async () => {
    const { siteJsonLd } = await import("./site-jsonld");
    expect(siteJsonLd({ base: "https://ishtopdim.uz/", description: "</script><b>", sameAs: [] })).not.toContain("</script>");
  });
});
