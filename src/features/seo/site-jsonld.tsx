import { getT } from "@/lib/i18n/server";
import { getServerEnv } from "@/lib/env";
import { BRAND } from "@/config/brand";

/**
 * Bosh sahifa uchun WebSite + Organization belgilari (schema.org). Google qidiruv natijasida sayt nomini («Ish topdim»,
 * «ishtopdim.uz» emas) va logotipni shulardan oladi. 2026-12-01: bosh sahifa StartHome'ga o'tgach belgilar yo'qolgan edi
 * (eski landing/home-page.tsx ishlatilmaydi) — Google natijasida "ishtopdim.uz" va globus belgisi chiqqan.
 * `url` — bosh sahifaning canonical manzili (oxirida "/"), nom — `<title>` va og:site_name bilan bir xil.
 */
export const SITE_ALTERNATE_NAMES = ["Ish Topdim", "ISH TOPDIM", "ishtopdim.uz"] as const;

export function siteJsonLd(opts: { base: string; description: string; sameAs: string[] }): string {
  const home = `${opts.base.replace(/\/$/, "")}/`;
  return JSON.stringify([
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: BRAND.name,
      alternateName: [...SITE_ALTERNATE_NAMES],
      url: home,
      inLanguage: ["uz", "ru", "en"],
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: BRAND.name,
      alternateName: [...SITE_ALTERNATE_NAMES],
      url: home,
      logo: { "@type": "ImageObject", url: `${home}icons/icon-512.png`, width: 512, height: 512 },
      description: opts.description,
      ...(opts.sameAs.length ? { sameAs: opts.sameAs } : {}),
    },
  ]).replace(/</g, "\\u003c");
}

/** Server komponent: bosh sahifaga qo'yiladi (rasmiy ijtimoiy tarmoqlar — footer bilan bir xil manba) */
export async function SiteJsonLd() {
  const { t } = await getT();
  const env = getServerEnv();
  const sameAs = [env.SOCIAL_TELEGRAM_URL, env.SOCIAL_INSTAGRAM_URL, env.SOCIAL_FACEBOOK_URL].filter((x): x is string => !!x);
  const json = siteJsonLd({ base: env.APP_URL, description: t("common.meta.org_description"), sameAs });
  return <script type="application/ld+json" data-site-jsonld dangerouslySetInnerHTML={{ __html: json }} />;
}
