import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Landmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getNodeInfo } from "@/features/find/queries";
import { GovCard } from "@/features/gov-vacancies/components/gov-card";
import { GOV_SOURCE_HOSTS, govListHref, parseGovListParams } from "@/features/gov-vacancies/format";
import { searchGov } from "@/features/gov-vacancies/queries";
import { getT } from "@/lib/i18n/server";
import { getDistricts, getRegions } from "@/lib/reference";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const PER_PAGE = 20;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  // ma'lumot ish.mehnat.uz'dan — takror kontent; qidiruv tizimlariga bu ro'yxat kerak emas (havolalar ochiq)
  return { title: t("easy.gov.list_title"), robots: { index: false, follow: true } };
}

/** /davlat-vakansiyalar — davlat bazasidagi (ish.mehnat.uz) vakansiyalar: kasb / matn / hudud bo'yicha, sahifalab */
export default async function GovVacanciesPage({ searchParams }: Props) {
  const params = parseGovListParams(await searchParams);
  const [{ t, name }, regions, districts, node] = await Promise.all([
    getT(),
    getRegions(),
    getDistricts(),
    params.nodeId ? getNodeInfo(params.nodeId).catch(() => null) : Promise.resolve(null),
  ]);
  const region = params.region ? (regions.find((r) => r.slug === params.region) ?? null) : null;
  const district = params.districtId && region ? (districts.find((d) => d.id === params.districtId && d.region_id === region.id) ?? null) : null;
  const res = await searchGov({
    nodeId: node?.id ?? null,
    text: node ? null : params.q,
    regionId: region?.id ?? null,
    districtId: district?.id ?? null,
    limit: PER_PAGE,
    offset: (params.page - 1) * PER_PAGE,
  });
  const total = res.ok ? res.total : 0;
  const pages = Math.max(1, Math.ceil(Math.min(total, 5000) / PER_PAGE));
  const what = node ? name(node.trail.at(-1)!) : params.q ? `«${params.q}»` : t("easy.search.all_professions");
  const where = district && region ? `${name(district)}, ${name(region)}` : region ? name(region) : t("easy.location.whole_country");
  const base = { nodeId: node?.id ?? null, q: node ? "" : params.q, region: region?.slug ?? null, districtId: district?.id ?? null };

  return (
    <div className="container-wide space-y-4 py-4 text-lg sm:py-6">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
          <Landmark className="size-7 shrink-0 text-primary-ink" aria-hidden />
          {t("easy.gov.list_title")}
        </h1>
        <p className="text-base text-muted-foreground">{t("easy.gov.list_desc", { host: GOV_SOURCE_HOSTS })}</p>
        <p className="flex flex-wrap gap-1.5 pt-1" data-gov-summary>
          {[what, where].map((s) => (
            <span key={s} className="inline-flex min-h-8 items-center rounded-full bg-secondary px-3 text-sm font-semibold">
              {s}
            </span>
          ))}
          {res.ok && total ? <span className="inline-flex min-h-8 items-center px-1 text-sm font-semibold text-muted-foreground">{t("easy.search.found", { count: total >= 5000 ? "5 000+" : total })}</span> : null}
        </p>
      </header>

      {res.ok && res.items.length ? (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {res.items.map((job) => (
            <li key={job.id}>
              <GovCard job={job} />
            </li>
          ))}
        </ul>
      ) : (
        <section className="space-y-4 rounded-2xl border-2 border-dashed border-border bg-card p-6 text-center">
          <h2 className="text-xl font-bold">{t("easy.gov.list_empty")}</h2>
          <Button asChild size="lg" variant="outline">
            <Link href="/search?mode=jobs">{t("easy.gov.back_to_search")}</Link>
          </Button>
        </section>
      )}

      {pages > 1 ? (
        <nav className="flex items-center justify-between gap-3" aria-label="pagination">
          {params.page > 1 ? (
            <Button asChild variant="outline" className="h-11 px-4 text-base">
              <Link href={govListHref({ ...base, page: params.page - 1 })}>
                <ArrowLeft className="size-5" aria-hidden /> {t("easy.search.prev")}
              </Link>
            </Button>
          ) : (
            <span />
          )}
          <span className="text-base font-semibold text-muted-foreground">{t("easy.search.page_of", { page: params.page, pages })}</span>
          {params.page < pages ? (
            <Button asChild className="h-11 px-4 text-base">
              <Link href={govListHref({ ...base, page: params.page + 1 })}>
                {t("easy.search.next")} <ArrowRight className="size-5" aria-hidden />
              </Link>
            </Button>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
