"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, ExternalLink, Landmark, Loader2, MapPin, Phone, UsersRound } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { formatDayMonth, formatMoney, formatPhone, telHref } from "@/lib/format/core";
import { cn } from "@/lib/utils";
import { GOV_SOURCE_HOSTS, govHost, govSourceUrl, type GovSource } from "../format";
import { govPhones } from "../actions";
import type { GovCardData } from "../queries";

const cardCls =
  "group relative overflow-hidden rounded-2xl border border-border/70 bg-card px-4 py-3 shadow-card sm:p-5 transition-[translate,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-glow focus-within:border-primary/60";
const stretched =
  "after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring";

/**
 * Davlat bazasidagi vakansiya kartasi: lavozim · maosh · tashkilot · joy · o'rinlar soni · sana; pastda manba (ish.mehnat.uz,
 * osonish.uz yoki vacancy.gov.uz) va «Bog'lanish» (davlat xizmati tanlovida — «Ariza berish», portalga).
 */
export function GovCard({ job }: { job: GovCardData }) {
  const { t, locale } = useT();
  return (
    <article className={cn(cardCls, "min-w-0")} data-gov-card={job.id}>
      <h3 className="line-clamp-2 break-words text-lg font-bold leading-snug">
        <Link href={`/davlat-vakansiya/${job.id}`} prefetch={false} className={stretched}>
          {job.title}
        </Link>
      </h3>
      {job.salary ? (
        <p className="mt-1 text-base font-extrabold text-success sm:mt-1.5">
          {t("easy.gov.salary", {
            amount: formatMoney(job.salary, locale, { withCurrency: false }),
          })}
        </p>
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
      {/* bog'lanish (ega, 2026-12-25: «bog'lanish bossa telefon nomeri bilan saytga olib boradigan tugma chiqsin») */}
      <GovContact id={job.id} externalId={job.externalId} source={job.source} />
    </article>
  );
}

/** Kartalar ro'yxati + sarlavha (manba bilan) + «Hammasini ko'rish» */
export function GovList({
  items,
  total,
  href,
  title,
  className,
  columns = "2xl:grid-cols-2 3xl:grid-cols-3 4xl:grid-cols-4",
}: {
  items: GovCardData[];
  total: number;
  href: string;
  title?: string;
  className?: string;
  columns?: string;
}) {
  const { t } = useT();
  if (!items.length) return null;
  return (
    <section id="davlat" className={cn("scroll-mt-32 space-y-3", className)} data-gov-list aria-labelledby="gov-list-title">
      <div>
        <h2 id="gov-list-title" className="flex items-center gap-2 text-xl font-bold">
          <Landmark className="size-5 shrink-0 text-primary-ink" aria-hidden />
          {title ?? t("easy.gov.section_title")}
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{t("easy.gov.section_sub", { host: GOV_SOURCE_HOSTS })}</p>
      </div>
      <ul className={cn("grid grid-cols-1 gap-3", columns)}>
        {items.map((job) => (
          <li key={job.id}>
            <GovCard job={job} />
          </li>
        ))}
      </ul>
      {total > items.length ? (
        <Link
          href={href}
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-base font-semibold text-primary-ink hover:bg-primary-soft"
          data-gov-all
        >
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
    // chat pufagi kengligini kontent belgilaydi — uzun tashkilot nomi kartani ekrandan chiqarib yubormasin (ega skrinshoti, 25.12)
    <section className="w-full min-w-0 max-w-full space-y-2" data-guided-gov>
      <h3 className="flex items-start gap-2 text-base font-bold">
        <Landmark className="mt-0.5 size-5 shrink-0 text-primary-ink" aria-hidden />
        <span>{intro}</span>
      </h3>
      <ul className="grid min-w-0 grid-cols-1 gap-2.5">
        {gov.items.map((job) => (
          <li key={job.id} className="min-w-0">
            <GovCard job={job} />
          </li>
        ))}
      </ul>
      {gov.total > gov.items.length ? (
        <Link
          href={gov.href}
          className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-base font-semibold text-primary-ink hover:bg-primary-soft"
          data-guided-gov-all
        >
          {t("easy.gov.see_all", { count: gov.total })} <ArrowRight className="size-5 shrink-0" aria-hidden />
        </Link>
      ) : null}
    </section>
  );
}

/**
 * Ko'k qator — o'z natijalarimiz tepasida (ega, 2026-12-25: «qayerda ko'rinadi u vakansiyalar, qani» — pastda qolib ketardi):
 * «Davlat bazalarida yana N ta vakansiya · Ko'rish». `href` — sahifadagi bo'lim (#davlat) yoki ro'yxat sahifasi.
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
      <span className="min-w-0 flex-1">{t("easy.gov.more_banner", { count: total, host: GOV_SOURCE_HOSTS })}</span>
      <span className="inline-flex shrink-0 items-center gap-1 font-bold">
        {t("easy.gov.more_see")} <ArrowRight className="size-4" aria-hidden />
      </span>
    </Link>
  );
}

/**
 * «Bog'lanish»: bosilganda ish beruvchining raqami (0117, faqat shu vakansiya, faqat bosilganda) — «Qo'ng'iroq qilish» tugmasi va
 * manba saytidagi sahifaga havola. Raqam bazada yo'q — manba saytida ko'rish. Davlat xizmati tanlovi (vacancy.gov.uz) — raqam
 * yo'q, ariza portalda: «Ariza berish». `page` — vakansiya sahifasida: katta tugmalar.
 */
export function GovContact({ id, externalId, source: src = "mehnat", page = false }: { id: number; externalId: number; source?: GovSource; page?: boolean }) {
  const { t } = useT();
  const [phones, setPhones] = useState<string[] | null>(null);
  const [pending, start] = useTransition();
  const open = () => start(async () => setPhones(await govPhones(id).catch(() => [])));
  const host = govHost(src);
  if (src === "davxizmat") {
    const apply = (
      <a
        href={govSourceUrl(externalId, src)}
        target="_blank"
        rel="noopener nofollow"
        className={cn(
          "press relative z-10 inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary font-bold text-primary-foreground hover:bg-primary-hover",
          page ? "min-h-14 w-full px-4 py-3 text-lg" : "min-h-10 px-3.5 text-sm",
        )}
        data-gov-apply
      >
        {page ? t("easy.gov.apply_site", { host }) : t("easy.gov.apply")} <ExternalLink className={page ? "size-5 shrink-0" : "size-4 shrink-0"} aria-hidden />
      </a>
    );
    return page ? (
      apply
    ) : (
      <div className="mt-2.5 flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-xs font-semibold text-muted-foreground" data-gov-source>
          {t("easy.gov.source_short", { host })}
        </p>
        {apply}
      </div>
    );
  }
  const source = (
    <a
      href={govSourceUrl(externalId, src)}
      target="_blank"
      rel="noopener nofollow"
      className={cn(
        "relative z-10 inline-flex items-center justify-center gap-2 rounded-xl border border-border-strong bg-card text-center font-semibold text-primary-ink hover:bg-secondary",
        page ? "min-h-14 w-full px-4 py-2.5 text-lg" : "min-h-11 w-full px-3 py-2 text-sm",
      )}
      data-gov-open
    >
      {t("easy.gov.open_site", { host })} <ExternalLink className="size-4 shrink-0" aria-hidden />
    </a>
  );
  if (phones === null) {
    return page ? (
      <div className="grid gap-2">
        <button
          type="button"
          onClick={open}
          disabled={pending}
          className="press inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-success px-4 py-3 text-lg font-bold text-success-foreground hover:bg-success/90 disabled:opacity-70"
          data-gov-contact
        >
          {pending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Phone className="size-5" aria-hidden />} {t("easy.gov.show_phone")}
        </button>
        {source}
      </div>
    ) : (
      <div className="mt-2.5 flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-xs font-semibold text-muted-foreground" data-gov-source>
          {t("easy.gov.source_short", { host })}
        </p>
        <button
          type="button"
          onClick={open}
          disabled={pending}
          className="press relative z-10 inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-sm font-bold text-primary-foreground hover:bg-primary-hover disabled:opacity-70"
          data-gov-contact
        >
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Phone className="size-4" aria-hidden />} {t("easy.gov.contact")}
        </button>
      </div>
    );
  }
  return (
    <div className={cn("relative z-10 grid gap-2", page ? "" : "mt-2.5")} role="status" data-gov-phones={phones.length}>
      {phones.map((p) => (
        <a
          key={p}
          href={telHref(p)}
          className={cn(
            "press inline-flex items-center justify-center gap-2 rounded-xl bg-success font-bold text-success-foreground hover:bg-success/90",
            page ? "min-h-14 px-4 text-xl" : "min-h-12 px-3 text-lg",
          )}
          data-gov-tel
        >
          <Phone className="size-5 shrink-0" aria-hidden /> {formatPhone(p)}
        </a>
      ))}
      {!phones.length ? (
        <p className="text-sm text-muted-foreground">{src === "mehnat" ? t("easy.gov.no_phone", { host }) : t("easy.gov.no_phone_generic", { host })}</p>
      ) : null}
      {source}
      {!page ? (
        <p className="truncate text-xs font-semibold text-muted-foreground" data-gov-source>
          {t("easy.gov.source_short", { host })}
        </p>
      ) : null}
    </div>
  );
}
