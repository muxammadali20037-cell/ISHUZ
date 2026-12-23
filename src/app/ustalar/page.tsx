import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { localeAlternates } from "@/lib/seo";
import { MastersShell } from "@/features/masters/components/masters-shell";
import { MastersUnavailable } from "@/features/masters/components/masters-unavailable";
import { CategoryIcon } from "@/features/masters/components/category-icon";
import { MasterCard } from "@/features/masters/components/master-card";
import {
  getMasterCategories,
  getMasterCategoryCounts,
  getPopularServiceIds,
  searchMasters,
} from "@/features/masters/queries";
import { masterSearchHref } from "@/features/masters/schema";
import { groupByCatalog } from "@/features/masters/catalog";
import { getServiceCatalog } from "@/features/masters/service-search";
import { ServiceSearchBox } from "@/features/masters/components/service-search-box";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return {
    title: t("masters.meta_title"),
    description: t("masters.meta_description"),
    alternates: localeAlternates("/ustalar", locale),
  };
}

/**
 * /ustalar — Xizmatlar (ega, 2026-12-17: master prompt «Katalog + AI qidiruv»). Tartib — mijoz qanday o'ylasa, shunday:
 * 1) «Qanday xizmat kerak?» — katta qidiruv (yozadi yoki aytadi: "Kranimdan suv oqyapti" → santexnik), misollar;
 * 2) 16 bo'lim (haqiqiy e'lonlar soni bilan) → bo'lim sahifasi → tur yoki aniq xizmat → natijalar;
 * 3) ko'p qidirilayotgan xizmatlar (haqiqiy statistika, bo'lmasa — yashirin), yangi e'lonlar; 4) usta uchun «Xizmatimni joylash».
 * Pastki menyu o'zgarmaydi (ega: "Hozirgidek qolsin"). Demo e'lonlar — faqat stendda, "Demo" belgisi bilan.
 */
export default async function MastersHomePage() {
  const [{ t, name }, categories, counts, catalog, popularIds, latest] = await Promise.all([
    getT(),
    getMasterCategories(),
    getMasterCategoryCounts(),
    getServiceCatalog(),
    getPopularServiceIds(),
    searchMasters({ sort: "new", limit: 4 }),
  ]);

  // 0076 hali qo'llanmagan baza (deploy oynasi): buzilgan katalog emas — halol "tayyorlanmoqda" holati
  if (!categories.length) return <MastersUnavailable />;

  const groups = groupByCatalog(catalog.groups, categories);
  const catById = new Map(categories.map((c) => [c.id, c]));
  const popular = popularIds
    .map((id) => catalog.services.find((s) => s.id === id))
    .filter((s): s is NonNullable<typeof s> => !!s && catById.has(s.category_id));
  const examples = [t("masters.catalog.ex1"), t("masters.catalog.ex2"), t("masters.catalog.ex3"), t("masters.catalog.ex4")];
  const anyDemo = !!latest?.items.some((m) => m.is_demo);

  return (
    <MastersShell search={false}>
      <div className="container-wide space-y-8 py-4 sm:py-6">
        <section className="rounded-2xl bg-primary px-4 py-6 text-primary-foreground sm:px-8 sm:py-10" data-masters-hero>
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{t("masters.catalog.hero_title")}</h1>
            <p className="mt-2 text-base text-primary-foreground/90 sm:text-lg">{t("masters.catalog.hero_sub")}</p>
            <div className="mt-5">
              <ServiceSearchBox />
            </div>
            {/* misollar: telefonda bitta qator (suriladi), kattada — o'raladi */}
            <div className="-mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" data-masters-examples>
              <span className="shrink-0 text-sm font-semibold text-primary-foreground">{t("masters.catalog.examples_label")}:</span>
              {examples.map((ex) => (
                <Link
                  key={ex}
                  href={masterSearchHref({ q: ex })}
                  prefetch={false}
                  className="press inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full bg-primary-hover px-3 text-sm font-semibold hover:bg-primary-hover/80"
                >
                  {ex}
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="masters-groups">
          <h2 id="masters-groups" className="text-xl font-bold">
            {t("masters.catalog.groups_title")}
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4" data-masters-groups>
            {groups.map(({ group, items }) => {
              const n = items.reduce((sum, c) => sum + (counts?.[c.id]?.active ?? 0), 0);
              return (
                <li key={group.id} className="flex min-w-0">
                  <Link
                    href={`/ustalar/bolim/${group.slug}`}
                    className="press flex min-h-24 w-full min-w-0 flex-col justify-between gap-2 rounded-2xl border border-border bg-card p-3 hover:border-primary/50"
                    data-group={group.slug}
                  >
                    <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary-ink" aria-hidden>
                      <CategoryIcon icon={group.icon} className="size-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-base font-bold leading-snug [overflow-wrap:anywhere]">{name(group)}</span>
                      <span className="block text-sm text-muted-foreground">
                        {n ? t("masters.catalog.group_count", { count: n }) : t("masters.catalog.group_none")}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        {popular.length ? (
          <section aria-labelledby="masters-popular" data-masters-popular>
            <h2 id="masters-popular" className="text-xl font-bold">
              {t("masters.catalog.popular_title")}
            </h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {popular.map((s) => (
                <li key={s.id}>
                  <Link
                    href={masterSearchHref({ service: `${catById.get(s.category_id)!.slug}.${s.slug}` })}
                    prefetch={false}
                    className="press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm font-semibold hover:border-primary/50"
                  >
                    <CategoryIcon icon={catById.get(s.category_id)!.icon} className="size-4 text-primary-ink" /> {name(s)}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {latest && latest.items.length ? (
          <section aria-labelledby="masters-latest" data-masters-latest>
            <div className="flex items-end justify-between gap-3">
              <h2 id="masters-latest" className="text-xl font-bold">
                {t("masters.catalog.latest_title")}
              </h2>
              <Link
                href={masterSearchHref({ sort: "new" })}
                className="-my-2 inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary-ink hover:underline"
              >
                {t("masters.see_all")} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {latest.items.map((m, i) => (
                <li key={m.id} className="flex">
                  <MasterCard m={m} priority={i < 2} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between" data-masters-provider>
          <div>
            <h2 className="text-lg font-bold">{t("masters.catalog.provider_title")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("masters.catalog.provider_desc")}</p>
          </div>
          <Link
            href="/ustalar/elon"
            className="press inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-highlight px-4 text-base font-bold text-highlight-foreground hover:bg-highlight-hover"
            data-masters-hero-post
          >
            <Plus className="size-5" aria-hidden /> {t("masters.catalog.provider_cta")}
          </Link>
        </section>

        {anyDemo ? (
          <p className="rounded-xl border border-dashed border-border bg-card px-4 py-3 text-sm text-muted-foreground" data-masters-demo-note>
            {t("masters.demo_note")}
          </p>
        ) : null}
      </div>
    </MastersShell>
  );
}
