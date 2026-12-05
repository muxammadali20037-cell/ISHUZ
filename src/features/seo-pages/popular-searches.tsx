import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { jobsHref } from "@/features/jobs/search-params";
import { LANDINGS } from "./landings";
import { landingText } from "./content";
import { POPULAR_REGIONS, regionIn } from "./region-in";

/**
 * "Ommabop qidiruvlar" — odamlar Google'ga yozadigan so'zlar bilan havolalar: "Toshkentda ish", "Kunlik ish", "Maslahatlar".
 * Google sahifalarni shu havolalar orqali topadi va ular nima haqida ekanini havola matnidan biladi.
 */
export async function PopularSearches({ exclude }: { exclude?: string }) {
  const { t, locale } = await getT();
  const links = [
    ...LANDINGS.filter((l) => l.path !== exclude).map((l) => ({ href: l.path, label: landingText(l, locale).short })),
    ...POPULAR_REGIONS.map((slug) => ({ href: jobsHref({ region: slug }), label: t("jobs.seo.region_jobs", { where: regionIn(slug, locale) ?? slug }) })),
    { href: "/students", label: t("jobs.seo.students") },
    ...(exclude === "/maslahatlar" ? [] : [{ href: "/maslahatlar", label: t("jobs.seo.articles_short") }]),
  ];
  const chip = "rounded-full border border-border bg-card px-3 py-1.5 text-sm text-foreground transition-colors hover:border-primary hover:text-primary-ink";
  return (
    <nav aria-label={t("jobs.seo.popular_title")} data-popular-searches>
      <h2 className="text-lg font-semibold">{t("jobs.seo.popular_title")}</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} prefetch={false} className={chip}>
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
