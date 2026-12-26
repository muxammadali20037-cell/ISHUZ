import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Briefcase, ChevronRight, FileText, Flag, Landmark, ShieldCheck, UserPlus, Users, UserSearch, Wrench } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Shell } from "@/components/shared/shell";
import { getT } from "@/lib/i18n/server";
import { localeAlternates } from "@/lib/seo";
import { formatDateTime } from "@/lib/format/date";
import { formatDayMonth, formatMoney } from "@/lib/format/core";
import { MASTERS_ENABLED } from "@/features/masters/flags";
import { getOpenStats } from "@/features/open-stats/queries";
import { barHeights, shortDay } from "@/features/open-stats/model";
import { SCAM_ARTICLE_HREF } from "@/features/safety/safety-note";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return { title: t("welcome.numbers.meta_title"), description: t("welcome.numbers.meta_description"), alternates: localeAlternates("/raqamlar", locale) };
}

type Item = { key: string; icon: LucideIcon; label: string; value: number | null; hint: string };

/**
 * /raqamlar — ochiq raqamlar (ega, 2026-12-26: «odamlar ishonishi uchun»). Bazadan to'g'ridan-to'g'ri, soatiga bir;
 * o'qilmagan son — ko'rsatilmaydi. Kichik bo'lsa ham haqiqiy son: sayt yangi ekani yashirilmaydi.
 */
export default async function OpenNumbersPage() {
  const [{ t, locale }, s] = await Promise.all([getT(), getOpenStats()]);
  const n = (v: number) => formatMoney(v, locale, { withCurrency: false });
  const groups: { title: string; items: Item[] }[] = s
    ? [
        {
          title: t("welcome.numbers.g_people"),
          items: [
            { key: "users", icon: Users, label: t("welcome.numbers.users"), value: s.users, hint: t("welcome.numbers.users_hint") },
            { key: "users_week", icon: UserPlus, label: t("welcome.numbers.users_week"), value: s.usersWeek, hint: t("welcome.numbers.users_week_hint") },
          ],
        },
        {
          title: t("welcome.numbers.g_jobs"),
          items: [
            { key: "workers", icon: UserSearch, label: t("welcome.numbers.workers"), value: s.workers, hint: t("welcome.numbers.workers_hint") },
            { key: "vacancies", icon: Briefcase, label: t("welcome.numbers.vacancies"), value: s.vacancies, hint: t("welcome.numbers.vacancies_hint") },
            { key: "gov", icon: Landmark, label: t("welcome.numbers.gov"), value: s.gov, hint: t("welcome.numbers.gov_hint") },
            ...(MASTERS_ENABLED ? [{ key: "masters", icon: Wrench, label: t("welcome.numbers.masters"), value: s.masters, hint: t("welcome.numbers.masters_hint") }] : []),
          ],
        },
        {
          title: t("welcome.numbers.g_results"),
          items: [
            { key: "applications", icon: FileText, label: t("welcome.numbers.applications"), value: s.applications, hint: t("welcome.numbers.applications_hint") },
            { key: "hired", icon: BadgeCheck, label: t("welcome.numbers.hired"), value: s.hired, hint: t("welcome.numbers.hired_hint") },
            { key: "companies", icon: ShieldCheck, label: t("welcome.numbers.companies"), value: s.companies, hint: t("welcome.numbers.companies_hint") },
          ],
        },
        {
          title: t("welcome.numbers.g_safety"),
          items: [
            { key: "rejected", icon: ShieldCheck, label: t("welcome.numbers.rejected"), value: s.rejected, hint: t("welcome.numbers.rejected_hint") },
            { key: "reports", icon: Flag, label: t("welcome.numbers.reports"), value: s.reports, hint: t("welcome.numbers.reports_hint") },
          ],
        },
      ]
    : [];
  const heights = s ? barHeights(s.weekly.map((w) => w.count)) : [];
  return (
    <Shell>
      <div className="container-narrow space-y-6 py-6 sm:py-10">
        <header>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t("welcome.numbers.title")}</h1>
          <p className="mt-3 text-lg leading-relaxed text-muted-foreground">{t("welcome.numbers.lead")}</p>
          {s ? (
            <p className="mt-2 text-sm text-muted-foreground" data-numbers-updated>
              {t("welcome.numbers.updated", { time: formatDateTime(s.at, locale) })}
            </p>
          ) : null}
        </header>

        {!s ? (
          <p className="rounded-2xl border border-border bg-card p-5 text-base" role="status" data-numbers-unavailable>
            {t("welcome.numbers.unavailable")}
          </p>
        ) : null}

        {groups.map((g) => {
          const shown = g.items.filter((it) => it.value !== null);
          if (!shown.length) return null;
          return (
            <section key={g.title} className="space-y-3" aria-label={g.title}>
              <h2 className="text-xl font-bold">{g.title}</h2>
              <dl className="grid gap-3 sm:grid-cols-2">
                {shown.map((it) => (
                  <div key={it.key} className="rounded-2xl border border-border bg-card p-4" data-number={it.key}>
                    <dt className="flex items-center gap-2 text-base font-semibold text-muted-foreground">
                      <it.icon className="size-5 shrink-0 text-primary-ink" aria-hidden /> {it.label}
                    </dt>
                    <dd className="mt-1 text-3xl font-extrabold tabular-nums">{n(it.value!)}</dd>
                    <dd className="mt-1 text-sm text-muted-foreground">{it.hint}</dd>
                  </div>
                ))}
              </dl>
            </section>
          );
        })}

        {s && s.weekly.some((w) => w.count !== null) ? (
          <section className="space-y-3 rounded-2xl border border-border bg-card p-5" aria-labelledby="haftalik-title">
            <h2 id="haftalik-title" className="text-xl font-bold">
              {t("welcome.numbers.weekly_title")}
            </h2>
            <p className="text-sm text-muted-foreground">{t("welcome.numbers.weekly_hint")}</p>
            <ol className="flex h-48 items-end gap-1.5 sm:gap-3" data-numbers-weekly>
              {s.weekly.map((w, i) => {
                const last = i === s.weekly.length - 1;
                const day = formatDayMonth(w.from, locale);
                return (
                  <li key={w.from} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-xs font-bold tabular-nums sm:text-sm">{w.count === null ? "—" : n(w.count)}</span>
                    <span className={`w-full rounded-t-md ${last ? "bg-primary/50" : "bg-primary"}`} style={{ height: `${heights[i]}%` }} aria-hidden />
                    <span className="w-full text-center text-2xs leading-tight text-muted-foreground sm:text-xs">{last ? t("welcome.numbers.this_week") : shortDay(w.from)}</span>
                    <span className="sr-only">{t("welcome.numbers.week_sr", { date: day, count: w.count ?? "—" })}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        ) : null}

        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <h2 className="text-xl font-bold">{t("welcome.numbers.how_title")}</h2>
          <ul className="mt-3 space-y-2.5">
            {[1, 2, 3].map((i) => (
              <li key={i} className="flex gap-2.5 text-base leading-relaxed">
                <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                <span>{t(`welcome.numbers.how_${i}`)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
            <Link href="/about" className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary-ink hover:underline">
              {t("common.site.nav_about")} <ChevronRight className="size-4" aria-hidden />
            </Link>
            <Link href={SCAM_ARTICLE_HREF} className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary-ink hover:underline">
              {t("jobs.safety.article")} <ChevronRight className="size-4" aria-hidden />
            </Link>
          </div>
        </section>
      </div>
    </Shell>
  );
}
