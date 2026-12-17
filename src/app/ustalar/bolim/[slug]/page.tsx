import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronLeft, ShieldAlert } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { localeAlternates } from "@/lib/seo";
import { MastersShell } from "@/features/masters/components/masters-shell";
import { MastersUnavailable } from "@/features/masters/components/masters-unavailable";
import { CategoryIcon } from "@/features/masters/components/category-icon";
import { ServiceSearchBox } from "@/features/masters/components/service-search-box";
import { getMasterCategories, getMasterCategoryCounts } from "@/features/masters/queries";
import { getServiceCatalog } from "@/features/masters/service-search";
import { groupByCatalog } from "@/features/masters/catalog";
import { masterSearchHref } from "@/features/masters/schema";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const [{ t, name, locale }, { slug }, catalog] = await Promise.all([getT(), params, getServiceCatalog()]);
  const group = catalog.groups.find((g) => g.slug === slug);
  if (!group) return { title: t("masters.name") };
  return {
    title: `${t("masters.catalog.group_meta", { group: name(group) })} · ${t("masters.name")}`,
    alternates: localeAlternates(`/ustalar/bolim/${group.slug}`, locale),
  };
}

/**
 * /ustalar/bolim/[slug] — bitta bo'lim (ega, 2026-12-17: 16 bo'lim): ichidagi turlar va har turning aniq xizmatlari.
 * Xizmatni bosadi → shu xizmat bo'yicha ustalar; turni bosadi → turdagi barcha e'lonlar. Tibbiy bo'limda — ogohlantirish.
 */
export default async function MasterGroupPage({ params }: { params: Params }) {
  const [{ t, name }, { slug }, categories, counts, catalog] = await Promise.all([
    getT(),
    params,
    getMasterCategories(),
    getMasterCategoryCounts(),
    getServiceCatalog(),
  ]);
  if (!categories.length) return <MastersUnavailable />;
  const group = catalog.groups.find((g) => g.slug === slug);
  if (!group) notFound();
  const items = groupByCatalog(catalog.groups, categories).find((x) => x.group.id === group.id)?.items ?? [];
  const licensed = items.some((c) => c.licensed) || catalog.services.some((s) => s.licensed && items.some((c) => c.id === s.category_id));

  return (
    <MastersShell search={false}>
      <div className="container-wide space-y-5 py-4 sm:py-6" data-masters-group-page={group.slug}>
        <Link href="/ustalar" className="-ml-1 inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary-ink hover:underline">
          <ChevronLeft className="size-5" aria-hidden /> {t("masters.catalog.group_back")}
        </Link>
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary-ink" aria-hidden>
            <CategoryIcon icon={group.icon} className="size-6" />
          </span>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{name(group)}</h1>
        </div>
        <div className="max-w-2xl">
          <ServiceSearchBox size="md" />
        </div>
        {licensed ? (
          <p className="flex gap-2 rounded-2xl bg-warning-soft p-3 text-sm text-foreground" data-license-note>
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
            <span>{t("masters.catalog.license_note")}</span>
          </p>
        ) : null}
        <ul className="grid gap-3 lg:grid-cols-2">
          {items.map((c) => {
            const n = counts?.[c.id]?.active ?? 0;
            const services = catalog.services.filter((s) => s.category_id === c.id);
            return (
              <li key={c.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm" data-category={c.slug}>
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-ink" aria-hidden>
                    <CategoryIcon icon={c.icon} className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold leading-snug">{name(c)}</h2>
                    <p className="text-sm text-muted-foreground">{n ? t("masters.catalog.group_count", { count: n }) : t("masters.catalog.group_none")}</p>
                  </div>
                  <Link
                    href={masterSearchHref({ category: c.slug })}
                    prefetch={false}
                    className="-my-2 inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-primary-ink hover:underline"
                    data-category-all
                  >
                    {t("masters.catalog.group_all")} <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </div>
                {services.length ? (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {services.map((s) => (
                      <li key={s.id}>
                        <Link
                          href={masterSearchHref({ service: `${c.slug}.${s.slug}` })}
                          prefetch={false}
                          className="press inline-flex min-h-11 items-center gap-1 rounded-full border border-border bg-background px-3 text-sm font-semibold hover:border-primary/50 hover:bg-primary-soft/40"
                          data-service={`${c.slug}.${s.slug}`}
                        >
                          {name(s)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </MastersShell>
  );
}
