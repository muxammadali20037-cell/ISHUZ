import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Plus, Search, ShieldCheck, Star, Timer } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { localeAlternates } from "@/lib/seo";
import { MastersShell } from "@/features/masters/components/masters-shell";
import { MastersUnavailable } from "@/features/masters/components/masters-unavailable";
import { CategoryIcon } from "@/features/masters/components/category-icon";
import { MasterCard } from "@/features/masters/components/master-card";
import {
  getMasterCategories,
  getMasterCategoryCounts,
  searchMasters,
} from "@/features/masters/queries";
import { masterSearchHref } from "@/features/masters/schema";
import { masterServiceKeys } from "@/features/masters/services";
import { groupCategories } from "@/features/masters/groups";
import { EmptyState } from "@/components/ui/misc";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return {
    title: t("masters.meta_title"),
    description: t("masters.meta_description"),
    alternates: localeAlternates("/ustalar", locale),
  };
}

/**
 * /ustalar — "Universal ustalar" bosh sahifasi: sarlavha (turkuaz), qidiruv, 12 ta xizmat kategoriyasi (haqiqiy sonlar bilan),
 * eng ko'p e'lonli kategoriyalar bo'yicha 4 tadan karta, "E'lon joylash". Demo e'lonlar "Demo" belgisi bilan; haqiqiylari avval.
 */
export default async function MastersHomePage() {
  const [{ t, name }, categories, counts] = await Promise.all([
    getT(),
    getMasterCategories(),
    getMasterCategoryCounts(),
  ]);
  const withCount = categories.map((c) => ({
    c,
    n: counts?.[c.id]?.active ?? 0,
    real: counts?.[c.id]?.real ?? 0,
  }));
  const featured = [...withCount]
    .filter((x) => x.n > 0)
    .sort((a, b) => b.real - a.real || b.n - a.n)
    .slice(0, 3);
  const sections = await Promise.all(
    featured.map(async (f) => ({
      ...f,
      result: await searchMasters({ category: f.c.slug, limit: 4 }),
    })),
  );
  const anyDemo = sections.some((s) => s.result?.items.some((m) => m.is_demo));

  // 0076 hali qo'llanmagan baza (deploy oynasi): buzilgan katalog emas — halol "tayyorlanmoqda" holati
  if (!categories.length) return <MastersUnavailable />;

  return (
    <MastersShell>
      <div className="container-wide space-y-8 py-4 sm:py-6">
        <section
          className="relative overflow-hidden rounded-2xl bg-primary px-5 py-7 text-primary-foreground sm:px-8 sm:py-10"
          data-masters-hero
        >
          <div className="relative max-w-2xl">
            <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t("masters.name")}
            </h1>
            <p className="mt-2 text-lg text-primary-foreground/90 sm:text-xl">
              {t("masters.tagline")}
            </p>
            <form
              action="/ustalar/qidiruv"
              method="get"
              role="search"
              className="mt-5 flex gap-2"
            >
              <label htmlFor="masters-hero-q" className="sr-only">
                {t("masters.search_label")}
              </label>
              <div className="relative min-w-0 flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  id="masters-hero-q"
                  name="q"
                  type="search"
                  placeholder={t("masters.search_placeholder")}
                  className="h-12 w-full rounded-xl border-0 bg-card pl-10 pr-3 text-base text-foreground outline-none ring-2 ring-transparent focus:ring-card/60"
                />
              </div>
              <button
                type="submit"
                className="press h-12 shrink-0 rounded-xl bg-card px-4 text-base font-bold text-primary-ink hover:bg-primary-soft"
              >
                {t("masters.search")}
              </button>
            </form>
            <ul className="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
              {[
                [Timer, t("masters.badges.fast")],
                [ShieldCheck, t("masters.badges.moderated")],
                [Star, t("masters.badges.reviews")],
              ].map(([Icon, label]) => {
                const I = Icon as typeof Timer;
                return (
                  <li
                    key={String(label)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-primary-hover px-3 py-1.5"
                  >
                    <I className="size-4" aria-hidden /> {String(label)}
                  </li>
                );
              })}
            </ul>
            {/* xizmat ko'rsatuvchi uchun — o'z xizmatini joylash (ega, 2026-12-16) */}
            <Link
              href="/ustalar/elon"
              className="press mt-5 inline-flex min-h-12 items-center gap-2 rounded-xl bg-card px-4 text-base font-bold text-primary-ink hover:bg-primary-soft"
              data-masters-hero-post
            >
              <Plus className="size-5" aria-hidden /> {t("masters.hero_post")}
            </Link>
          </div>
        </section>

        <section aria-labelledby="masters-cats">
          <h2 id="masters-cats" className="text-xl font-bold">
            {t("masters.categories_title")}
          </h2>
          {/* turlar mavzu guruhlarida (ega, 2026-12-16: "tushunarli, joy-joyida"): har qatorda — nomi, e'lonlar soni, misollar */}
          <div className="mt-3 space-y-5" data-masters-categories>
            {groupCategories(withCount.map((x) => ({ ...x, slug: x.c.slug }))).map((g) => (
              <div key={g.key} data-masters-group={g.key}>
                <h3 className="px-1 text-base font-extrabold">{t(`masters.groups.${g.key}`)}</h3>
                <ul className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {g.items.map(({ c, n }) => {
                    const ex = masterServiceKeys(c.slug)
                      .slice(0, 3)
                      .map((k) => t(`masters.svc.${c.slug}.${k}`))
                      .join(", ");
                    return (
                      <li key={c.id} className="flex min-w-0">
                        <Link
                          href={masterSearchHref({ category: c.slug })}
                          className="press flex min-h-16 w-full min-w-0 items-center gap-3 rounded-2xl border border-border bg-card px-3 py-2.5 hover:border-primary/50"
                          data-category={c.slug}
                        >
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-ink" aria-hidden>
                            <CategoryIcon icon={c.icon} className="size-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-base font-bold leading-snug">{name(c)}</span>
                            {ex ? <span className="block truncate text-sm text-muted-foreground">{ex}</span> : null}
                          </span>
                          <span className="shrink-0 text-sm font-semibold text-muted-foreground">{n ? t("masters.count", { count: n }) : t("masters.count_none")}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {sections.length ? (
          sections.map((s) => (
            <section
              key={s.c.id}
              aria-labelledby={`masters-sec-${s.c.slug}`}
              data-masters-section={s.c.slug}
            >
              <div className="flex items-end justify-between gap-3">
                <h2
                  id={`masters-sec-${s.c.slug}`}
                  className="flex items-center gap-2 text-xl font-bold"
                >
                  <CategoryIcon
                    icon={s.c.icon}
                    className="size-6 text-primary-ink"
                  />{" "}
                  {name(s.c)}
                </h2>
                <Link
                  href={masterSearchHref({ category: s.c.slug })}
                  className="-my-2 inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary-ink hover:underline"
                >
                  {t("masters.see_all")}{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
              {s.result ? (
                <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 3xl:grid-cols-5 4xl:grid-cols-6">
                  {s.result.items.map((m, i) => (
                    <li key={m.id} className="flex">
                      <MasterCard m={m} priority={i < 2} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-muted-foreground">
                  {t("easy.start.list_error_desc")}
                </p>
              )}
            </section>
          ))
        ) : (
          <EmptyState
            title={t("masters.results.empty_title")}
            description={t("masters.results.empty_desc")}
          />
        )}

        {anyDemo ? (
          <p
            className="rounded-xl border border-dashed border-border bg-card px-4 py-3 text-sm text-muted-foreground"
            data-masters-demo-note
          >
            {t("masters.demo_note")}
          </p>
        ) : null}
      </div>
    </MastersShell>
  );
}
