"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, Landmark, MapPin, Phone, UsersRound } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { formatDayMonth, formatMoney } from "@/lib/format/core";
import { cn } from "@/lib/utils";
import { GOV_SOURCE_HOST } from "../format";
import type { GovCardData } from "../queries";

const cardCls =
  "group relative overflow-hidden rounded-2xl border border-border/70 bg-card px-4 py-3 shadow-card sm:p-5 transition-[translate,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-glow focus-within:border-primary/60";
const stretched = "after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring";

/**
 * Davlat bazasidagi vakansiya kartasi: lavozim · maosh · tashkilot · joy · o'rinlar soni · sana; pastda manba (ish.mehnat.uz).
 * Telefon yo'q — ish.mehnat.uz'da ham faqat kirgan foydalanuvchiga ko'rinadi; bog'lanish vakansiya sahifasidagi tugma orqali.
 */
export function GovCard({ job }: { job: GovCardData }) {
  const { t, locale } = useT();
  return (
    <article className={cardCls} data-gov-card={job.id}>
      <h3 className="line-clamp-2 break-words text-lg font-bold leading-snug">
        <Link href={`/davlat-vakansiya/${job.id}`} prefetch={false} className={stretched}>
          {job.title}
        </Link>
      </h3>
      {job.salary ? (
        <p className="mt-1 text-base font-extrabold text-success sm:mt-1.5">{t("easy.gov.salary", { amount: formatMoney(job.salary, locale, { withCurrency: false }) })}</p>
      ) : (
        <p className="mt-1 text-sm font-semibold text-muted-foreground sm:mt-1.5">{t("easy.gov.salary_hidden")}</p>
      )}
      <p className="mt-1.5 flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground/90 sm:mt-3">
        <Landmark className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="truncate">{job.company}</span>
      </p>
      <ul className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground sm:mt-2">
        <li className="flex min-w-0 items-center gap-1" title={job.place}>
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{job.place}</span>
        </li>
        {job.slots > 1 ? (
          <li className="flex shrink-0 items-center gap-1">
            <UsersRound className="size-3.5 shrink-0" aria-hidden />
            <span className="whitespace-nowrap">{t("easy.gov.slots", { count: job.slots })}</span>
          </li>
        ) : null}
        {job.date ? (
          <li className="flex shrink-0 items-center gap-1">
            <CalendarDays className="size-3.5 shrink-0" aria-hidden />
            <span className="whitespace-nowrap">{formatDayMonth(job.date, locale)}</span>
          </li>
        ) : null}
      </ul>
      {/* bog'lanish yo'li ko'rinib tursin (ega, 2026-12-25: «ish qidirganlar bog'lanish tugmasini topolmay adashib qolmaydimi»):
          vakansiya sahifasida — qanday bog'lanish qadamlari va ish.mehnat.uz'dagi telefonga havola */}
      <div className="mt-2.5 flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-xs font-semibold text-muted-foreground" data-gov-source>
          {t("easy.gov.source_short", { host: GOV_SOURCE_HOST })}
        </p>
        <Link
          href={`/davlat-vakansiya/${job.id}#boglanish`}
          prefetch={false}
          className="relative z-10 inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-sm font-bold text-primary-foreground hover:bg-primary-hover"
          data-gov-contact
        >
          <Phone className="size-4" aria-hidden /> {t("easy.gov.contact")}
        </Link>
      </div>
    </article>
  );
}

/** Kartalar ro'yxati + sarlavha (manba bilan) + «Hammasini ko'rish» */
export function GovList({ items, total, href, title, className, columns = "2xl:grid-cols-2 3xl:grid-cols-3 4xl:grid-cols-4" }: { items: GovCardData[]; total: number; href: string; title?: string; className?: string; columns?: string }) {
  const { t } = useT();
  if (!items.length) return null;
  return (
    <section id="davlat" className={cn("scroll-mt-32 space-y-3", className)} data-gov-list aria-labelledby="gov-list-title">
      <div>
        <h2 id="gov-list-title" className="flex items-center gap-2 text-xl font-bold">
          <Landmark className="size-5 shrink-0 text-primary-ink" aria-hidden />
          {title ?? t("easy.gov.section_title")}
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{t("easy.gov.section_sub", { host: GOV_SOURCE_HOST })}</p>
      </div>
      <ul className={cn("grid grid-cols-1 gap-3", columns)}>
        {items.map((job) => (
          <li key={job.id}>
            <GovCard job={job} />
          </li>
        ))}
      </ul>
      {total > items.length ? (
        <Link href={href} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-base font-semibold text-primary-ink hover:bg-primary-soft" data-gov-all>
          {t("easy.gov.see_all", { count: total })} <ArrowRight className="size-5 shrink-0" aria-hidden />
        </Link>
      ) : null}
    </section>
  );
}

/** Chatdagi qisqa ro'yxat: kirish matni (soni bilan), kartalar, «Hammasini ko'rish» (davlat vakansiyalari sahifasi) */
export function GovChatList({ gov, intro }: { gov: { items: GovCardData[]; total: number; href: string }; intro: string }) {
  const { t } = useT();
  if (!gov.items.length) return null;
  return (
    <section className="space-y-2" data-guided-gov>
      <h3 className="flex items-start gap-2 text-base font-bold">
        <Landmark className="mt-0.5 size-5 shrink-0 text-primary-ink" aria-hidden />
        <span>{intro}</span>
      </h3>
      <ul className="grid gap-2.5">
        {gov.items.map((job) => (
          <li key={job.id}>
            <GovCard job={job} />
          </li>
        ))}
      </ul>
      {gov.total > gov.items.length ? (
        <Link href={gov.href} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-base font-semibold text-primary-ink hover:bg-primary-soft" data-guided-gov-all>
          {t("easy.gov.see_all", { count: gov.total })} <ArrowRight className="size-5 shrink-0" aria-hidden />
        </Link>
      ) : null}
    </section>
  );
}

/**
 * Ko'k qator — o'z natijalarimiz tepasida (ega, 2026-12-25: «qayerda ko'rinadi u vakansiyalar, qani» — pastda qolib ketardi):
 * «Davlat bazasida (ish.mehnat.uz) yana N ta vakansiya · Ko'rish». `href` — sahifadagi bo'lim (#davlat) yoki ro'yxat sahifasi.
 */
export function GovMoreBanner({ total, href }: { total: number; href: string }) {
  const { t } = useT();
  if (total <= 0) return null;
  return (
    <Link
      href={href}
      prefetch={false}
      className="flex min-h-12 items-center gap-2.5 rounded-xl border border-primary/25 bg-primary-soft px-3.5 py-2 text-base font-semibold text-primary-ink hover:bg-primary/15"
      data-gov-more
    >
      <Landmark className="size-5 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">{t("easy.gov.more_banner", { count: total, host: GOV_SOURCE_HOST })}</span>
      <span className="inline-flex shrink-0 items-center gap-1 font-bold">
        {t("easy.gov.more_see")} <ArrowRight className="size-4" aria-hidden />
      </span>
    </Link>
  );
}
