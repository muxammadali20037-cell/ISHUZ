import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { JobsResults } from "@/features/jobs/components/jobs-results";
import { jobsListMetadata, jobsListTitle } from "@/features/jobs/metadata";
import { jobsHref, parseJobsSearchParams } from "@/features/jobs/search-params";
import { applyUnderstoodToJobs } from "@/features/search/apply";
import { getSearchDictionary } from "@/features/search/dictionary";
import { understandQuery } from "@/features/search/understand";
import { getCategories } from "@/lib/reference";
import { DirectionBrowser } from "@/features/professions/components/direction-browser";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return jobsListMetadata(parseJobsSearchParams(await searchParams));
}

/** /jobs — ommaviy qidiruv (anonim ham). Filtrlar URL da. */
export default async function JobsPage({ searchParams }: Props) {
  const params = parseJobsSearchParams(await searchParams);
  // "chilonzorda kechki smenaga kassir" → tuman, grafik, kasb filtrlari (aynan qidiruv so'ralmagan bo'lsa)
  if (params.q && !params.exact) {
    const next = applyUnderstoodToJobs(params, understandQuery(params.q, await getSearchDictionary()), params.q);
    if (next) redirect(jobsHref(next));
  }
  // Soha tanlangan — katta yo'nalishlar paneli (har yo'nalishda nechta vakansiya bor)
  const [category, heading] = await Promise.all([
    params.category ? getCategories().then((list) => list.find((c) => c.slug === params.category) ?? null) : null,
    jobsListTitle(params),
  ]);
  return (
    <>
      {/* "Ish: Toshkent shahri — vakansiyalar" — Google sahifa mavzusini sarlavhadan ham oladi (hamma sahifada "Ish qidirish" emas) */}
      <h1 className="sr-only">{heading}</h1>
      {category ? (
        <DirectionBrowser kind="jobs" category={category} currentSlug={params.profession} hrefFor={(slug) => jobsHref({ ...params, profession: slug, subcategory: null, page: 1 })} />
      ) : null}
      <JobsResults params={params} />
    </>
  );
}
