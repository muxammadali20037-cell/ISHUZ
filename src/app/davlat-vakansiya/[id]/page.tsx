import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Landmark, MapPin, Phone, Plus, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { govEducation, govHost, govListHref, isBoilerplate } from "@/features/gov-vacancies/format";
import { GovContact } from "@/features/gov-vacancies/components/gov-card";
import { getGov } from "@/features/gov-vacancies/queries";
import { SafetyNote } from "@/features/safety/safety-note";
import { getT } from "@/lib/i18n/server";
import { formatDayMonth, formatMoney } from "@/lib/format/core";
import { getLanguages, getRegions } from "@/lib/reference";

type Props = { params: Promise<{ id: string }> };

function parseId(raw: string): number | null {
  return /^\d{1,15}$/.test(raw) ? Number(raw) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = parseId((await params).id);
  const [{ t }, job] = await Promise.all([getT(), id ? getGov(id) : Promise.resolve(null)]);
  if (!job) return { title: t("easy.gone.title"), robots: { index: false } };
  // takror kontent (manba — davlat bazasi): indekslanmaydi, havolalar ochiq
  return {
    title: t("easy.gov.meta_title", { title: job.title, company: job.company }),
    robots: { index: false, follow: true },
  };
}

/** Davlat bazasidagi vakansiya: ma'lumot, manba havolasi (shart), bog'lanish (tanlovda — ariza berish), o'zi haqida e'lon taklifi */
export default async function GovVacancyPage({ params }: Props) {
  const id = parseId((await params).id);
  const job = id ? await getGov(id) : null;
  if (!job) notFound();
  const [{ t, locale, name }, languages, regions] = await Promise.all([getT(), getLanguages(), getRegions()]);
  const edu = govEducation(job.education);
  const langNames = (job.languages ?? "")
    .split(/[,\s]+/)
    .filter(Boolean)
    .map((code) => {
      const l = languages.find((x) => x.code === code.toLowerCase());
      return l ? name({ name_uz: l.name_uz, name_ru: l.name_ru }) : code.toUpperCase();
    });
  const region = job.regionId ? regions.find((r) => r.id === job.regionId) : undefined;
  const host = govHost(job.source);
  const sections: Array<[string, string | null]> = [
    [t("easy.gov.duties"), isBoilerplate(job.duties) ? null : job.duties],
    [t("easy.gov.requirements"), isBoilerplate(job.requirements) ? null : job.requirements],
    [t("easy.gov.conditions"), job.conditions],
    [t("easy.gov.specialties"), isBoilerplate(job.specialties) ? null : job.specialties],
    [t("easy.gov.benefits"), isBoilerplate(job.benefits) ? null : job.benefits],
  ];
  const facts: Array<[string, string]> = [
    ...(edu || job.education ? ([[t("easy.gov.education"), edu ? t(`easy.gov.edu_${edu}`) : job.education!]] as Array<[string, string]>) : []),
    ...(job.experience !== null
      ? ([[t("easy.gov.experience"), job.experience > 0 ? t("easy.gov.experience_years", { count: job.experience }) : t("easy.gov.no_experience")]] as Array<
          [string, string]
        >)
      : []),
    ...(langNames.length ? ([[t("easy.gov.languages"), langNames.join(", ")]] as Array<[string, string]>) : []),
  ];

  return (
    <div className="container-narrow space-y-5 py-4 text-lg sm:py-6">
      <Link
        href={govListHref({ nodeId: job.nodeId, region: region?.slug ?? null })}
        className="inline-flex min-h-11 items-center gap-2 text-base font-semibold text-primary-ink hover:underline"
      >
        <ArrowLeft className="size-5" aria-hidden /> {t("easy.gov.list_title")}
      </Link>

      <article className="space-y-4 rounded-2xl border border-border/70 bg-card p-5 shadow-card sm:p-6">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-sm font-semibold text-muted-foreground">
          <Landmark className="size-4" aria-hidden /> {t("easy.gov.badge", { host })}
        </p>
        <h1 className="break-words text-2xl font-extrabold leading-tight sm:text-3xl">{job.title}</h1>
        {job.salary && !job.hideSalary ? (
          <p className="text-xl font-extrabold text-success">
            {t("easy.gov.salary", {
              amount: formatMoney(job.salary, locale, { withCurrency: false }),
            })}
          </p>
        ) : (
          <p className="text-base font-semibold text-muted-foreground">{t("easy.gov.salary_hidden")}</p>
        )}
        <ul className="space-y-2 text-base">
          <li className="flex items-start gap-2 font-semibold">
            <Landmark className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="break-words">{job.company}</span>
          </li>
          <li className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
            <span>{job.place}</span>
          </li>
          {job.slots > 1 ? (
            <li className="flex items-start gap-2">
              <UsersRound className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
              <span>{t("easy.gov.slots", { count: job.slots })}</span>
            </li>
          ) : null}
          {job.date ? (
            <li className="flex items-start gap-2">
              <CalendarDays className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
              <span>
                {t("easy.gov.published", {
                  date: formatDayMonth(job.date, locale),
                })}
              </span>
            </li>
          ) : null}
          {job.deadline ? (
            <li className="flex items-start gap-2 font-semibold text-warning" data-gov-deadline>
              <CalendarDays className="mt-0.5 size-5 shrink-0" aria-hidden />
              <span>
                {t("easy.gov.deadline", {
                  date: formatDayMonth(job.deadline, locale),
                })}
              </span>
            </li>
          ) : null}
        </ul>

        {facts.length ? (
          <dl className="grid gap-x-6 gap-y-2 rounded-xl bg-secondary/60 p-4 text-base sm:grid-cols-2">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm text-muted-foreground">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        {sections.map(([title, text]) =>
          text ? (
            <section key={title} className="space-y-1">
              <h2 className="text-lg font-bold">{title}</h2>
              <p className="whitespace-pre-line break-words text-base text-foreground/90">{text}</p>
            </section>
          ) : null,
        )}

        <div className="space-y-3 border-t border-border pt-4" id="boglanish">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Phone className="size-5 text-primary-ink" aria-hidden /> {t("easy.gov.contact_title")}
          </h2>
          {/* raqam — bosilganda (0117); bazada bo'lmasa — manba saytidagi sahifa (ish.mehnat.uz'da — qanday topish qadamlari);
              davlat xizmati tanlovi — ariza portalda */}
          {job.source === "davxizmat" ? (
            <p className="text-base" data-gov-contest>
              {t("easy.gov.contest_note", { host })}
            </p>
          ) : null}
          <GovContact id={job.id} externalId={job.externalId} source={job.source} page />
          {job.source === "mehnat" ? (
            <details className="rounded-xl bg-secondary/60 p-3 text-base" data-gov-steps-box>
              <summary className="cursor-pointer font-semibold">{t("easy.gov.how_title", { host })}</summary>
              <ol className="mt-2 space-y-1.5" data-gov-steps>
                {[t("easy.gov.how_1", { host }), t("easy.gov.how_2"), t("easy.gov.how_3")].map((step, i) => (
                  <li key={step} className="flex gap-2.5">
                    <span
                      className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary-ink"
                      aria-hidden
                    >
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </details>
          ) : null}
          <p className="text-sm text-muted-foreground">
            {t("easy.gov.source_note", {
              host,
              name: t(`easy.gov.src_name_${job.source}`),
            })}
          </p>
        </div>
      </article>

      {/* firibgarlikdan eslatma (ega, 2026-12-26): davlat bazasidagi e'lon ham — qo'ng'iroqdan keyin pul yoki karta so'rashsa */}
      <SafetyNote />

      {/* ish beruvchi to'g'ridan-to'g'ri qo'ng'iroq qilishi uchun — o'zi haqida e'lon (kirmasdan ham joylanadi) */}
      <section className="space-y-3 rounded-2xl border border-primary/20 bg-primary-soft p-5">
        <p className="text-base">{t("easy.gov.post_cta")}</p>
        <Button asChild size="lg" className="h-auto min-h-12 w-full whitespace-normal py-2 text-base">
          <Link href="/post/worker">
            <Plus className="size-5" aria-hidden /> {t("easy.guided.post_link")}
          </Link>
        </Button>
      </section>
    </div>
  );
}
