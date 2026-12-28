import { socialLinks } from "@/lib/social";
import { PlayStoreButton } from "@/components/shared/play-store-button";
import { SocialLinks } from "@/components/shared/social-links";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";
import { getServerEnv } from "@/lib/env";
import { BrandLogo } from "@/components/shared/brand-logo";
import { LanguageSelect } from "@/components/shared/language-switcher";
import { BRAND } from "@/config/brand";
import { EMPTY_FIND, findHref } from "@/features/find/params";
import { MASTERS_ENABLED } from "@/features/masters/flags";
import { LANDING_BY_ID } from "@/features/seo-pages/landings";
import { landingText } from "@/features/seo-pages/content";

interface FooterLink {
  href: string;
  label: string;
  external?: boolean;
}

/**
 * Bosh sahifa pastki qismi (to'q ko'k). Faqat haqiqiy sahifa va oqimlarga havolalar: narxlar — to'lovlar yoqilgan bo'lsa,
 * aloqa — SUPPORT_EMAIL sozlangan bo'lsa, Telegram — rasmiy bot sozlangan bo'lsa, ijtimoiy tarmoqlar — SOCIAL_*_URL
 * sozlangan bo'lsa (soxta ijtimoiy tarmoq havolalari yo'q).
 */
export async function SiteFooter({ compact = false }: { compact?: boolean } = {}) {
  const { t, locale } = await getT();
  const { SUPPORT_EMAIL, TELEGRAM_BOT_USERNAME, SOCIAL_TELEGRAM_URL, SOCIAL_INSTAGRAM_URL, SOCIAL_FACEBOOK_URL } = getServerEnv();
  const social = socialLinks({ SOCIAL_TELEGRAM_URL, SOCIAL_INSTAGRAM_URL, SOCIAL_FACEBOOK_URL });
  const bot = TELEGRAM_BOT_USERNAME?.replace(/^@/, "") || null;
  // ommabop qidiruv sahifalari (/kunlik-ish va h.k.): Google ularni shu havolalar va havola matni orqali topadi
  const landing = (id: keyof typeof LANDING_BY_ID): FooterLink => ({ href: LANDING_BY_ID[id].path, label: landingText(LANDING_BY_ID[id], locale).short });
  const columns: { title: string; links: FooterLink[] }[] = [
    {
      title: t("welcome.market.footer_seekers"),
      links: [
        { href: "/jobs", label: t("welcome.market.f_jobs") },
        { href: "/companies", label: t("common.site.nav_companies") },
        landing("kunlik-ish"),
        landing("masofaviy-ish"),
        landing("tajribasiz-ish"),
        { href: "/kasblar", label: t("welcome.market.f_professions") },
        { href: "/maslahatlar", label: t("jobs.seo.articles_short") },
        { href: "/jobs/xarita", label: t("map.title") },
        // alohida bo'limlar (sarlavhada joy tor bo'lganda ham nomi bilan topilsin)
        { href: "/ai", label: t("easy.aiws.nav.ai") },
        ...(MASTERS_ENABLED ? [{ href: "/ustalar", label: t("masters.name") }] : []),
      ],
    },
    {
      title: t("welcome.market.footer_employers"),
      links: [
        { href: "/post/vacancy", label: t("welcome.market.f_post") },
        { href: findHref(EMPTY_FIND, { mode: "workers", any: true, region: "all" }), label: t("welcome.market.f_workers") },
        { href: "/for-employers", label: t("common.site.nav_for_employers") },
        // "Tariflar" (0080) — har doim: e'lon bepul bo'lsa ham halol ko'rsatadi (Oddiy — "Bepul")
        { href: "/pricing", label: t("welcome.market.f_pricing") },
      ],
    },
    {
      title: t("welcome.market.footer_company"),
      links: [
        { href: "/about", label: t("common.site.nav_about") },
        { href: "/raqamlar", label: t("welcome.numbers.title") },
        ...(SUPPORT_EMAIL ? [{ href: `mailto:${SUPPORT_EMAIL}`, label: t("welcome.market.f_contact"), external: true }] : []),
        { href: "/help", label: t("common.footer.support") },
        { href: "/terms", label: t("common.footer.terms") },
        { href: "/privacy", label: t("common.footer.privacy") },
        { href: "/cookies", label: t("common.footer.cookies") },
        { href: "/account-deletion", label: t("common.footer.deletion") },
      ],
    },
  ];
  const linkCls = "inline-flex min-h-11 items-center text-base text-navy-muted hover:text-navy-foreground hover:underline";
  return (
    <footer className="page-with-tabbar mt-8 bg-navy text-navy-foreground md:pb-0">
      {/* compact — kirgan foydalanuvchi: telefon va planshetda katta havolalar ro'yxati yo'q (bo'limlar bosh sahifa menyusida;
          ega, 2026-11-15: "telefonda yozuvlar juda ko'p") — faqat pastki qator va huquqiy havolalar */}
      <div className={cn("container-wide grid grid-cols-1 gap-8 py-10 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))] lg:py-14", compact && "max-lg:hidden")}>
        <div>
          <Link href="/" className="inline-flex min-h-11 items-center" aria-label={BRAND.name}>
            <BrandLogo onDark className="text-2xl" />
          </Link>
          <p className="mt-2 text-base font-semibold">{t("common.site.tagline")}</p>
          <p className="mt-1 max-w-xs text-sm leading-relaxed text-navy-muted">{t("welcome.market.footer_about")}</p>
          <div className="mt-4">
            <p className="mb-1.5 text-sm font-bold">{t("welcome.market.footer_language")}</p>
            {/* to'q (navy) footer — tanlagich ham to'q tonda, matni och */}
            <LanguageSelect tone="dark" />
          </div>
          {bot ? (
            <a href={`https://t.me/${bot}`} target="_blank" rel="noopener noreferrer" className={`${linkCls} mt-2`}>
              {t("welcome.market.f_telegram")} · @{bot}
            </a>
          ) : null}
          <SocialLinks links={social} tone="dark" title={t("welcome.market.f_social")} className="mt-4" />
          <PlayStoreButton where="footer" tone="dark" className="mt-4 max-w-xs" />
        </div>
        {columns.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="text-sm font-extrabold uppercase tracking-wide">{c.title}</p>
            <ul className="mt-2">
              {c.links.map((l) => (
                <li key={`${c.title}:${l.label}`}>
                  {l.external ? (
                    <a href={l.href} className={linkCls}>
                      {l.label}
                    </a>
                  ) : (
                    <Link href={l.href} prefetch={false} className={linkCls}>
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-navy-line">
        <div className="container-wide flex flex-wrap items-center gap-x-5 gap-y-1 py-4 text-sm text-navy-muted">
          <p className="py-1">{t("common.footer.rights", { year: new Date().getFullYear() })}</p>
          {compact ? (
            <span className="flex min-w-0 flex-wrap gap-x-5 lg:hidden">
              <Link href="/terms" prefetch={false} className="inline-flex min-h-11 items-center hover:text-navy-foreground hover:underline">
                {t("common.footer.terms")}
              </Link>
              <Link href="/privacy" prefetch={false} className="inline-flex min-h-11 items-center hover:text-navy-foreground hover:underline">
                {t("common.footer.privacy")}
              </Link>
            </span>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
