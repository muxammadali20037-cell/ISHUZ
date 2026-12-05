import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ChevronRight, PenLine } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { getServerEnv } from "@/lib/env";
import { DEFAULT_OG_IMAGE, localeAlternates } from "@/lib/seo";
import { BRAND } from "@/config/brand";
import { Shell } from "@/components/shared/shell";
import { buttonVariants } from "@/components/ui/button";
import { SiteFooter } from "@/features/landing/market/site-footer";
import { searchVacancyCardsWithTotal } from "@/features/jobs/queries";
import { VacancyList } from "@/features/jobs/components/vacancy-list";
import { jobsHref } from "@/features/jobs/search-params";
import { EMPTY_FIND, findHref } from "@/features/find/params";
import { cn } from "@/lib/utils";
import { LANDING_BY_ID, type LandingId } from "./landings";
import { breadcrumbJsonLd, faqJsonLd, landingText, pickLandingItems } from "./content";
import { PopularSearches } from "./popular-searches";

/** "Barchasini ko'rish" — qidiruvdagi o'sha filtr (natijalar sahifasida maosh, hudud va boshqa filtrlar) */
function allHref(id: LandingId): string {
  if (id === "kunlik-ish") return findHref({ ...EMPTY_FIND, mode: "jobs", pay: "daily", region: "all", district: null });
  if (id === "tajribasiz-ish") return jobsHref({ noExperience: true });
  if (id === "masofaviy-ish") return jobsHref({ remote: true });
  return jobsHref({ employment: ["part_time"] });
}

/** kunlik ish: oxirgi shuncha e'lon ichidan kunbay haqlilari saralanadi */
const DAILY_SCAN = 60;

export async function landingMetadata(id: LandingId): Promise<Metadata> {
  const { locale } = await getT();
  const l = LANDING_BY_ID[id];
  const tx = landingText(l, locale);
  return {
    title: tx.title,
    description: tx.description,
    alternates: localeAlternates(l.path, locale),
    openGraph: { title: `${tx.title} · ${BRAND.name}`, description: tx.description, url: l.path, type: "website", images: [DEFAULT_OG_IMAGE] },
  };
}

/**
 * Ommabop qidiruv sahifasi (/kunlik-ish va h.k.): sarlavha, foydali matn, mos e'lonlar (bo'lmasa — "e'lon bering, bepul"),
 * maslahatlar, savol-javob (FAQPage) va boshqa ommabop qidiruvlarga havolalar.
 */
export async function SearchLanding({ id }: { id: LandingId }) {
  const l = LANDING_BY_ID[id];
  const [{ t, locale }, result] = await Promise.all([getT(), searchVacancyCardsWithTotal({ ...l.args, p_limit: l.onlyDaily ? DAILY_SCAN : 6, p_offset: 0 })]);
  const { items, total } = pickLandingItems(l, result);
  const tx = landingText(l, locale);
  const base = getServerEnv().APP_URL.replace(/\/$/, "");
  const crumbs = breadcrumbJsonLd([
    { name: t("jobs.seo.home"), url: `${base}/` },
    { name: tx.h1, url: `${base}${l.path}` },
  ]);
  return (
    <Shell footer={<SiteFooter />}>
      <script type="application/ld+json" data-faq-jsonld dangerouslySetInnerHTML={{ __html: faqJsonLd(tx.faq) }} />
      <script type="application/ld+json" data-breadcrumb-jsonld dangerouslySetInnerHTML={{ __html: crumbs }} />
      <div className="container-app space-y-8 py-6 sm:py-10">
        <header className="max-w-3xl">
          <nav aria-label="breadcrumb" className="mb-3 flex items-center gap-1 text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground">
              {t("jobs.seo.home")}
            </Link>
            <ChevronRight className="size-4" aria-hidden />
            <span className="text-foreground">{tx.h1}</span>
          </nav>
          <h1 className="text-page font-semibold tracking-tight sm:text-page-lg">{tx.h1}</h1>
          <div className="mt-3 space-y-3 text-lg leading-relaxed text-muted-foreground">
            {tx.intro.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={allHref(id)} className={cn(buttonVariants({ size: "lg" }))} data-landing-all>
              {total ? t("jobs.seo.now_count", { count: String(total) }) : t("jobs.seo.all_matching")}
              <ChevronRight className="size-4" aria-hidden />
            </Link>
            <Link href="/post/worker" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>
              <PenLine className="size-4" aria-hidden />
              {t("jobs.seo.post_cta")}
            </Link>
          </div>
        </header>

        <section aria-label={t("jobs.seo.latest")}>
          {items.length ? (
            <>
              <h2 className="mb-3 text-xl font-semibold">{t("jobs.seo.latest")}</h2>
              <VacancyList items={items} layout="row" />
            </>
          ) : (
            <p className="rounded-2xl bg-secondary/60 p-4 text-muted-foreground" data-landing-empty>
              {t("jobs.seo.empty")}
            </p>
          )}
        </section>

        <section aria-labelledby="landing-tips" className="max-w-3xl">
          <h2 id="landing-tips" className="text-xl font-semibold">
            {tx.tipsTitle}
          </h2>
          <ul className="mt-3 space-y-2.5">
            {tx.tips.map((tip) => (
              <li key={tip} className="flex gap-3 leading-relaxed">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary-ink" aria-hidden />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="landing-faq" className="max-w-3xl">
          <h2 id="landing-faq" className="text-xl font-semibold">
            {t("jobs.seo.faq_title")}
          </h2>
          <div className="mt-3 divide-y divide-border rounded-2xl border border-border bg-card">
            {tx.faq.map((f) => (
              <details key={f.q} className="group p-4" open>
                <summary className="cursor-pointer list-none font-medium">{f.q}</summary>
                <p className="mt-2 leading-relaxed text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <PopularSearches exclude={l.path} />
      </div>
    </Shell>
  );
}
