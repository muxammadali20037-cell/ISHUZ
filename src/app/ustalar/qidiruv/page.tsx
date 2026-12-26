import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { CheckCircle2, ChevronLeft, ChevronRight, CircleHelp, ShieldAlert, SlidersHorizontal, Sparkles } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { localeAlternates } from "@/lib/seo";
import { getDistricts, getRegions } from "@/lib/reference";
import { formatMoneyShort } from "@/lib/format/core";
import { getSessionUserId } from "@/features/auth/session";
import { MastersShell } from "@/features/masters/components/masters-shell";
import { MastersUnavailable } from "@/features/masters/components/masters-unavailable";
import { CategoryIcon } from "@/features/masters/components/category-icon";
import { MasterCard } from "@/features/masters/components/master-card";
import { ServiceSearchBox } from "@/features/masters/components/service-search-box";
import { getMasterCategories, searchMasters } from "@/features/masters/queries";
import { getServiceCatalog, logServiceSearch, resolveServiceQuery, searchSubject, type ServiceResolution } from "@/features/masters/service-search";
import { MASTER_PRICE_STEPS, masterSearchHref, parseMasterSearch } from "@/features/masters/schema";
import { MASTER_PAGE_SIZE } from "@/features/masters/types";
import { EmptyState } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const [{ t, name, locale }, p, categories] = await Promise.all([getT(), searchParams.then(parseMasterSearch), getMasterCategories()]);
  const c = p.category ? categories.find((x) => x.slug === p.category) : null;
  const filtered = !!(p.q || p.service || p.region || p.exp || p.price || p.rating || p.page > 1);
  // faqat tur tanlangan sahifa ("Santexnik", "Konditsioner ustasi") — qidiruvga mos sarlavha, tavsif va til versiyalari;
  // sitemap'da ham shu manzil (masterSearchHref({ category })). Filtrli/sahifalangan variantlar — noindex.
  if (c && !filtered) {
    return {
      title: t("masters.seo.cat_title", { name: name(c) }),
      description: t("masters.seo.cat_description", { name: name(c) }),
      alternates: localeAlternates(masterSearchHref({ category: c.slug }), locale),
    };
  }
  return {
    title: `${c ? name(c) : t("masters.results.title")} · ${t("masters.name")}`,
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

/**
 * /ustalar/qidiruv — xizmat qidiruvi (ega, 2026-12-17: master prompt). Yozilgan gap tushuniladi (lug'at, kerak bo'lsa AI):
 * «Tushundim: Santexnik › Kran va smesitel · Bugun · Chilonzor» — noto'g'ri bo'lsa «O'zgartirish»; bir nechta turga to'g'ri
 * kelsa — bitta aniqlovchi savol. Turdagi aniq xizmatlar — chiplar; filtrlar: hudud, tuman, narx, reyting, tajriba, tartib
 * (oddiy GET forma — JS'siz ishlaydi). Natijalar faqat bazadagi haqiqiy e'lonlar (demo — faqat stendda, belgisi bilan).
 */
export default async function MastersSearchPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const p = parseMasterSearch(raw);
  // usta e'loni hozirgina joylandi (oynama-oyna formadan) — kategoriyasida "E'loningiz joylandi"
  const justPosted = raw.joylandi === "1";
  const [{ t, name, locale }, categories, regions, catalog, userId] = await Promise.all([
    getT(),
    getMasterCategories(),
    getRegions(),
    getServiceCatalog(),
    getSessionUserId(),
  ]);
  // 0076 hali qo'llanmagan baza: filtrlar va "0 ta e'lon" emas — bosh sahifadagi kabi halol holat
  if (!categories.length) return <MastersUnavailable />;

  // yozilgan gap — tur yoki xizmat URL'da tanlanmagan bo'lsa tushuniladi
  const resolution: ServiceResolution | null =
    p.q && !p.category && !p.service ? await resolveServiceQuery(p.q, { categories, services: catalog.services, userId, allowClarify: !p.exact }) : null;
  const result = await searchMasters(p, { resolution });
  const activeSlug = p.category || p.service.split(".")[0] || result?.understood || "";
  const current = activeSlug ? (categories.find((c) => c.slug === activeSlug) ?? null) : null;
  const service = result?.service ?? null;
  const group = current ? (catalog.groups.find((g) => g.id === current.group_id) ?? null) : null;
  const region = result?.regionSlug ? (regions.find((r) => r.slug === result.regionSlug) ?? null) : null;
  const districts = region ? await getDistricts(region.id) : [];
  const district = result?.districtId ? (districts.find((d) => d.id === result.districtId) ?? null) : null;
  const licensed = !!(current?.licensed || service?.licensed);
  const pageCount = result ? Math.max(1, Math.ceil(result.total / MASTER_PAGE_SIZE)) : 1;
  // tanilgan tur/xizmat/hudud keyingi havolalarda aniq parametr bo'lib qoladi (sahifalash, filtr)
  const base = {
    ...p,
    category: service ? "" : current?.slug || "",
    service: service && current ? `${current.slug}.${service.slug}` : "",
    region: region?.slug ?? "",
    district: district?.id ?? "",
  };

  if (resolution && p.page === 1 && result) {
    const subject = await searchSubject();
    after(() =>
      logServiceSearch({ subject, query: p.q, locale, resolution, categoryId: current?.id ?? null, regionId: region?.id ?? null, results: result.total }),
    );
  }

  const chip = (on: boolean) =>
    cn(
      "press inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold",
      on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/50",
    );
  const when = resolution?.when ? t(`masters.catalog.when_${resolution.when}`) : null;
  const understoodBits = resolution
    ? [when, resolution.urgent ? t("masters.catalog.urgent") : null, district ? name(district) : region && !p.region ? name(region) : null].filter(
        (x): x is string => !!x,
      )
    : [];
  const select = "h-11 w-full rounded-xl border border-input bg-background px-3 text-base font-normal";
  // tanlangan xizmat — chiplar qatorida birinchi (telefonda surmasdan ko'rinadi)
  const services = current
    ? catalog.services.filter((s) => s.category_id === current.id).sort((a, b) => Number(b.id === service?.id) - Number(a.id === service?.id))
    : [];
  // hech narsa tanilmadi va topilmadi — filtr va "0 ta" o'rniga faqat tushuntirish
  const lost = !!resolution && !current && !resolution.clarify && !!result && result.total === 0;

  return (
    <MastersShell search={false}>
      <div className="container-wide space-y-4 py-4 sm:py-6">
        {justPosted ? (
          <p className="flex items-start gap-2 rounded-2xl border-2 border-success/50 bg-success-soft p-4 text-base font-semibold" role="status" data-masters-posted>
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden /> {t("masters.wizard.done_live")}
          </p>
        ) : null}

        <div className="max-w-3xl">
          <ServiceSearchBox initial={p.q} size="md" />
        </div>

        {resolution && (resolution.category || resolution.clarify) ? (
          <section className="rounded-2xl border border-border bg-card p-3.5 shadow-sm sm:p-4" data-masters-understood={resolution.source}>
            {current ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                <span className="text-sm font-semibold text-muted-foreground">{t("masters.catalog.understood")}</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-sm font-bold text-primary-ink" data-understood-service>
                  <CategoryIcon icon={current.icon} className="size-4" /> {name(current)}
                  {service ? <> › {name(service)}</> : null}
                </span>
                {understoodBits.map((b) => (
                  <span key={b} className="rounded-full bg-secondary px-3 py-1 text-sm font-semibold">
                    {b}
                  </span>
                ))}
                <Link href={group ? `/ustalar/bolim/${group.slug}` : "/ustalar"} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-ink underline-offset-2 hover:underline" data-understood-change>
                  {t("masters.catalog.change")}
                </Link>
              </div>
            ) : null}
            {resolution.problem ? <p className="mt-2 text-base">{resolution.problem}</p> : null}
            {resolution.requirements.length ? (
              <p className="mt-2 text-sm text-muted-foreground" data-understood-requirements>
                {t("masters.catalog.requirements", { list: resolution.requirements.join(", ") })} {t("masters.catalog.requirements_hint")}
              </p>
            ) : null}
            {resolution.clarify ? (
              <div className={cn(current && "mt-3 border-t border-border pt-3")} data-masters-clarify>
                <p className="flex items-center gap-2 text-base font-bold">
                  <CircleHelp className="size-5 shrink-0 text-primary-ink" aria-hidden /> {resolution.clarify.question}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">{t("masters.catalog.clarify_hint")}</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {resolution.clarify.options.map((o) => (
                    <li key={o}>
                      <Link href={masterSearchHref({ q: o, exact: true })} prefetch={false} className={chip(false)}>
                        {o}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {resolution.source === "ai" ? (
              <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                <Sparkles className="size-3.5" aria-hidden /> {t("masters.catalog.understood_ai")}
              </p>
            ) : null}
          </section>
        ) : null}

        <div>
          {group ? (
            <Link href={`/ustalar/bolim/${group.slug}`} className="-ml-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary-ink hover:underline">
              <ChevronLeft className="size-4" aria-hidden /> {name(group)}
            </Link>
          ) : null}
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            {current ? <CategoryIcon icon={current.icon} className="size-7 text-primary-ink" /> : null}
            {service ? name(service) : current ? name(current) : t("masters.results.title")}
          </h1>
          {result && !lost ? <p className="mt-1 text-muted-foreground">{t("masters.results.found", { count: result.total })}</p> : null}
          {/* faqat tur sahifasida (filtrsiz): qidiruvdan kelgan odamga qisqa tushuntirish — nima bor va nima qilsa bo'ladi */}
          {current && !service && !resolution && !p.region && p.page === 1 ? (
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground sm:text-base" data-masters-cat-intro>
              {t("masters.seo.cat_intro", { name: name(current) })}
            </p>
          ) : null}
        </div>

        {licensed ? (
          <p className="flex gap-2 rounded-2xl bg-warning-soft p-3 text-sm text-foreground" data-license-note>
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
            <span>{t("masters.catalog.license_note")}</span>
          </p>
        ) : null}

        {/* turdagi aniq xizmatlar: gorizontal, telefonda suriladi */}
        {current ? (
          <ul
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:thin] sm:mx-0 sm:flex-wrap sm:px-0"
            aria-label={t("masters.results.category")}
            data-masters-chips
          >
            <li>
              <Link
                href={masterSearchHref({ ...base, q: "", category: current.slug, service: "", page: 1, exact: false })}
                className={chip(!service)}
                aria-current={!service ? "page" : undefined}
              >
                {t("masters.catalog.group_all")}
              </Link>
            </li>
            {services.map((s) => (
              <li key={s.id}>
                <Link
                  href={masterSearchHref({ ...base, q: "", category: "", service: `${current.slug}.${s.slug}`, page: 1, exact: false })}
                  className={chip(service?.id === s.id)}
                  aria-current={service?.id === s.id ? "page" : undefined}
                  data-service={`${current.slug}.${s.slug}`}
                >
                  {name(s)}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}

        <details className={cn("group rounded-2xl border border-border bg-card", lost && "hidden")} open={!!(p.region || p.price || p.rating || p.exp || p.sort !== "best") || undefined} data-masters-filters-box>
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-base font-bold [&::-webkit-details-marker]:hidden">
            <SlidersHorizontal className="size-5 text-primary-ink" aria-hidden /> {t("masters.results.filters")}
            <ChevronRight className="ml-auto size-5 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden />
          </summary>
          <form method="get" action="/ustalar/qidiruv" className="grid gap-3 border-t border-border p-3 sm:grid-cols-3 lg:grid-cols-6 lg:items-end" data-masters-filters>
            {base.category ? <input type="hidden" name="k" value={base.category} /> : null}
            {base.service ? <input type="hidden" name="x" value={base.service} /> : null}
            {!base.category && !base.service && p.q ? <input type="hidden" name="q" value={p.q} /> : null}
            <label className="grid gap-1 text-sm font-semibold">
              {t("masters.results.region")}
              <select name="region" defaultValue={base.region} className={select}>
                <option value="">{t("masters.results.all_regions")}</option>
                {regions.map((r) => (
                  <option key={r.id} value={r.slug}>
                    {name(r)}
                  </option>
                ))}
              </select>
            </label>
            {region && districts.length ? (
              <label className="grid gap-1 text-sm font-semibold">
                {t("masters.catalog.district")}
                <select name="d" defaultValue={base.district} className={select}>
                  <option value="">{t("masters.catalog.all_districts")}</option>
                  {districts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {name(d)}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="grid gap-1 text-sm font-semibold">
              {t("masters.catalog.price")}
              <select name="narx" defaultValue={String(p.price || "")} className={select}>
                <option value="">{t("masters.catalog.price_any")}</option>
                {MASTER_PRICE_STEPS.map((n) => (
                  <option key={n} value={n}>
                    {t("masters.catalog.price_upto", { amount: formatMoneyShort(n, locale) })}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">
              {t("masters.catalog.rating")}
              <select name="reyting" defaultValue={String(p.rating || "")} className={select}>
                <option value="">{t("masters.catalog.rating_any")}</option>
                <option value="4">{t("masters.catalog.rating_4")}</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">
              {t("masters.results.experience")}
              <select name="exp" defaultValue={String(p.exp || "")} className={select}>
                <option value="">{t("masters.results.exp_any")}</option>
                <option value="1">{t("masters.results.exp_1")}</option>
                <option value="3">{t("masters.results.exp_3")}</option>
                <option value="5">{t("masters.results.exp_5")}</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">
              {t("masters.results.sort")}
              <select name="sort" defaultValue={p.sort} className={select}>
                <option value="best">{t("masters.results.sort_best")}</option>
                <option value="new">{t("masters.results.sort_new")}</option>
                <option value="rating">{t("masters.results.sort_rating")}</option>
                <option value="price">{t("masters.results.sort_price")}</option>
                <option value="experience">{t("masters.results.sort_experience")}</option>
              </select>
            </label>
            <Button type="submit" className="h-11 text-base sm:col-span-3 lg:col-span-6">
              {t("masters.results.apply")}
            </Button>
          </form>
        </details>

        {!result ? (
          <EmptyState title={t("easy.start.list_error_title")} description={t("easy.start.list_error_desc")} />
        ) : result.items.length ? (
          <>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 3xl:grid-cols-5 4xl:grid-cols-6" data-masters-results>
              {result.items.map((m, i) => (
                <li key={m.id} className="flex">
                  <MasterCard m={m} priority={i < 4} />
                </li>
              ))}
            </ul>
            {result.items.some((m) => m.is_demo) ? (
              <p className="rounded-xl border border-dashed border-border bg-card px-4 py-3 text-sm text-muted-foreground">{t("masters.demo_note")}</p>
            ) : null}
            {pageCount > 1 ? (
              <nav className="flex items-center justify-between gap-3" aria-label={t("masters.results.page", { page: p.page })}>
                <Button asChild variant="outline" disabled={p.page <= 1} className="h-11 bg-card text-base">
                  <Link href={masterSearchHref({ ...base, page: Math.max(1, p.page - 1) })} aria-disabled={p.page <= 1}>
                    <ChevronLeft className="size-4" aria-hidden /> {t("masters.results.prev")}
                  </Link>
                </Button>
                <span className="text-sm font-semibold text-muted-foreground">
                  {p.page} / {pageCount}
                </span>
                <Button asChild variant="outline" disabled={p.page >= pageCount} className="h-11 bg-card text-base">
                  <Link href={masterSearchHref({ ...base, page: Math.min(pageCount, p.page + 1) })} aria-disabled={p.page >= pageCount}>
                    {t("masters.results.next")} <ChevronRight className="size-4" aria-hidden />
                  </Link>
                </Button>
              </nav>
            ) : null}
          </>
        ) : lost ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center" data-masters-unknown>
            <h2 className="text-lg font-bold">{t("masters.catalog.unknown_title")}</h2>
            <p className="mx-auto mt-1 max-w-xl text-muted-foreground">{t("masters.catalog.unknown_desc")}</p>
            <Button asChild className="mt-4 h-11 text-base">
              <Link href="/ustalar">{t("masters.catalog.none_groups")}</Link>
            </Button>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center" data-masters-empty>
            <h2 className="text-lg font-bold">{t("masters.catalog.none_title")}</h2>
            <p className="mx-auto mt-1 max-w-xl text-muted-foreground">{t("masters.catalog.none_desc")}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {base.region ? (
                <Button asChild variant="outline" className="h-11 bg-card text-base">
                  <Link href={masterSearchHref({ ...base, region: "", district: "", page: 1 })}>{t("masters.catalog.none_all_regions")}</Link>
                </Button>
              ) : null}
              <Button asChild variant="outline" className="h-11 bg-card text-base">
                <Link href={group ? `/ustalar/bolim/${group.slug}` : "/ustalar"}>{t("masters.catalog.none_groups")}</Link>
              </Button>
              <Button asChild className="h-11 bg-highlight text-base text-highlight-foreground hover:bg-highlight-hover">
                <Link href="/ustalar/elon">{t("masters.catalog.provider_cta")}</Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    </MastersShell>
  );
}
