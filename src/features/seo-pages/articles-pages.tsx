import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Clock } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { getServerEnv } from "@/lib/env";
import { DEFAULT_OG_IMAGE } from "@/lib/seo";
import { BRAND } from "@/config/brand";
import type { Locale } from "@/lib/i18n/config";
import { Shell } from "@/components/shared/shell";
import { SiteFooter } from "@/features/landing/market/site-footer";
import { ARTICLE_BY_SLUG, ARTICLES, ARTICLES_PATH, articlePath, articleText, readMinutes, type Article, type ArticleLink } from "./articles";
import { LANDING_BY_ID } from "./landings";
import { articleJsonLd, breadcrumbJsonLd, landingText, toLocaleUz, uzOnlyAlternates } from "./content";
import { PopularSearches } from "./popular-searches";

type T = Awaited<ReturnType<typeof getT>>["t"];

const textFor = (a: Article, locale: Locale) => toLocaleUz(articleText(a), locale);

function linkFor(id: ArticleLink, t: T, locale: Locale): { href: string; label: string } {
  if (id === "students") return { href: "/students", label: t("jobs.seo.students") };
  if (id === "post-worker") return { href: "/post/worker", label: t("jobs.seo.post_cta") };
  const l = LANDING_BY_ID[id];
  return { href: l.path, label: landingText(l, locale).short };
}

/** ruscha/inglizcha interfeysda: "maqolalar hozircha o'zbek tilida" */
function LangNote({ t, locale }: { t: T; locale: Locale }) {
  if (locale !== "ru" && locale !== "en") return null;
  return (
    <p className="rounded-2xl bg-secondary/60 px-4 py-3 text-sm text-muted-foreground" data-articles-lang-note>
      {t("jobs.seo.articles_lang_note")}
    </p>
  );
}

function Crumbs({ items }: { items: { name: string; href?: string }[] }) {
  return (
    <nav aria-label="breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
      {items.map((it, i) => (
        <span key={it.name} className="flex items-center gap-1">
          {i > 0 ? <ChevronRight className="size-4" aria-hidden /> : null}
          {it.href ? (
            <Link href={it.href} className="hover:text-foreground">
              {it.name}
            </Link>
          ) : (
            <span className="text-foreground">{it.name}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

function ArticleCards({ items, t, locale }: { items: Article[]; t: T; locale: Locale }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.map((a) => {
        const tx = textFor(a, locale);
        return (
          <li key={a.slug}>
            <Link
              href={articlePath(a.slug)}
              className="flex h-full flex-col rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary"
              data-article-card
            >
              <span className="font-semibold leading-snug">{tx.h1}</span>
              <span className="mt-1.5 line-clamp-3 text-sm text-muted-foreground">{tx.description}</span>
              <span className="mt-auto flex items-center gap-1.5 pt-3 text-sm text-muted-foreground">
                <Clock className="size-4" aria-hidden />
                {t("jobs.seo.min_read", { n: String(readMinutes(a)) })}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export async function articlesIndexMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  const title = t("jobs.seo.articles_title");
  const description = t("jobs.seo.articles_subtitle");
  return {
    title,
    description,
    alternates: uzOnlyAlternates(ARTICLES_PATH, locale),
    openGraph: { title: `${title} · ${BRAND.name}`, description, url: ARTICLES_PATH, type: "website", images: [DEFAULT_OG_IMAGE] },
  };
}

/** /maslahatlar — maqolalar ro'yxati */
export async function ArticlesIndex() {
  const { t, locale } = await getT();
  const base = getServerEnv().APP_URL.replace(/\/$/, "");
  const crumbs = breadcrumbJsonLd([
    { name: t("jobs.seo.home"), url: `${base}/` },
    { name: t("jobs.seo.articles_short"), url: `${base}${ARTICLES_PATH}` },
  ]);
  return (
    <Shell footer={<SiteFooter />}>
      <script type="application/ld+json" data-breadcrumb-jsonld dangerouslySetInnerHTML={{ __html: crumbs }} />
      <div className="container-app space-y-8 py-6 sm:py-10">
        <header className="max-w-3xl space-y-3">
          <Crumbs items={[{ name: t("jobs.seo.home"), href: "/" }, { name: t("jobs.seo.articles_short") }]} />
          <h1 className="text-page font-semibold tracking-tight sm:text-page-lg">{t("jobs.seo.articles_title")}</h1>
          <p className="text-lg leading-relaxed text-muted-foreground">{t("jobs.seo.articles_subtitle")}</p>
          <LangNote t={t} locale={locale} />
        </header>
        <ArticleCards items={ARTICLES} t={t} locale={locale} />
        <PopularSearches exclude={ARTICLES_PATH} />
      </div>
    </Shell>
  );
}

export async function articleMetadata(slug: string): Promise<Metadata> {
  const a = ARTICLE_BY_SLUG[slug];
  // noma'lum maqola — haqiqiy 404 (metadata bosqichida, sahifa oqimi boshlanmasdan)
  if (!a) notFound();
  const { locale } = await getT();
  const tx = textFor(a, locale);
  const path = articlePath(a.slug);
  return {
    title: tx.title,
    description: tx.description,
    alternates: uzOnlyAlternates(path, locale),
    openGraph: { title: tx.title, description: tx.description, url: path, type: "article", publishedTime: a.published, images: [DEFAULT_OG_IMAGE] },
  };
}

/** /maslahatlar/[slug] — bitta maqola: matn, foydali sahifalarga havolalar, boshqa maqolalar */
export async function ArticlePage({ slug }: { slug: string }) {
  const a = ARTICLE_BY_SLUG[slug];
  if (!a) notFound();
  const { t, locale } = await getT();
  const tx = textFor(a, locale);
  const base = getServerEnv().APP_URL.replace(/\/$/, "");
  const url = `${base}${articlePath(a.slug)}`;
  const jsonLd = articleJsonLd({ title: tx.h1, description: tx.description, url, published: a.published, base, brand: BRAND.name, lang: locale === "oz" ? "uz-Cyrl" : "uz" });
  const crumbs = breadcrumbJsonLd([
    { name: t("jobs.seo.home"), url: `${base}/` },
    { name: t("jobs.seo.articles_short"), url: `${base}${ARTICLES_PATH}` },
    { name: tx.h1, url },
  ]);
  const others = ARTICLES.filter((x) => x.slug !== a.slug);
  return (
    <Shell footer={<SiteFooter />}>
      <script type="application/ld+json" data-article-jsonld dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <script type="application/ld+json" data-breadcrumb-jsonld dangerouslySetInnerHTML={{ __html: crumbs }} />
      <div className="container-app space-y-10 py-6 sm:py-10">
        <article className="max-w-2xl" lang={locale === "oz" ? "uz-Cyrl" : "uz"}>
          <Crumbs items={[{ name: t("jobs.seo.home"), href: "/" }, { name: t("jobs.seo.articles_short"), href: ARTICLES_PATH }, { name: tx.h1 }]} />
          <h1 className="text-page font-semibold tracking-tight sm:text-page-lg">{tx.h1}</h1>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Clock className="size-4" aria-hidden />
            {t("jobs.seo.min_read", { n: String(readMinutes(a)) })}
          </p>
          <div className="mt-4">
            <LangNote t={t} locale={locale} />
          </div>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{tx.lead}</p>
          <div className="mt-2 space-y-4 text-base leading-relaxed sm:text-lg">
            {tx.blocks.map((b, i) =>
              "h2" in b ? (
                <h2 key={i} className="pt-4 text-xl font-semibold tracking-tight">
                  {b.h2}
                </h2>
              ) : "p" in b ? (
                <p key={i}>{b.p}</p>
              ) : (
                <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-primary-ink">
                  {b.ul.map((li) => (
                    <li key={li}>{li}</li>
                  ))}
                </ul>
              ),
            )}
          </div>
        </article>

        <nav aria-labelledby="article-related" className="max-w-2xl" data-article-related>
          <h2 id="article-related" className="text-lg font-semibold">
            {t("jobs.seo.related")}
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {a.related.map((id) => {
              const l = linkFor(id, t, locale);
              return (
                <li key={id}>
                  <Link
                    href={l.href}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-sm transition-colors hover:border-primary hover:text-primary-ink"
                  >
                    {l.label}
                    <ChevronRight className="size-4" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <section aria-labelledby="article-more" className="space-y-3">
          <h2 id="article-more" className="text-lg font-semibold">
            {t("jobs.seo.articles_title")}
          </h2>
          <ArticleCards items={others} t={t} locale={locale} />
        </section>

        <PopularSearches />
      </div>
    </Shell>
  );
}
