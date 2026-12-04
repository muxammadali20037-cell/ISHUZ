"use client";

import { useSyncExternalStore } from "react";
import { Briefcase, ChevronLeft, MapPin } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { formatMoney } from "@/lib/format/core";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar } from "@/components/ui/avatar";
import { SalaryText } from "./salary-text";
import type { CandidatePreviewData, ListingPreviewData, NavPreviewData, VacancyPreviewData } from "./nav-preview-data";

/**
 * Sahifaning "darhol" ko'rinishi (ega, 2026-12-04: "e'lon kartasini bosib ochishni tezlashtir", avtodrom12 uslubi): kartani
 * bosgan zahoti server javobini kutmasdan — kartada bor ma'lumot sahifadagi o'rnida, qolgani skelet. Server javobi kelgach
 * haqiqiy sahifa xuddi shu joyga chiziladi (sarlavha sakramaydi). Vakansiya (/jobs/[slug]), ishchi e'loni (/listing/[id]) va
 * ish beruvchi ko'radigan nomzod profili (/workers/[id]).
 *
 * Ma'lumot kartadagi havolaning `data-preview` atributida (JSON, nav-preview-data.ts) — NavProgress bosishda o'qiydi va bu
 * yerga yozadi; jobs/[slug]/loading.tsx ham shu ma'lumotni ko'rsatadi (oraliq skelet umumiy bo'lib qolmasin).
 * Faqat ko'rinish: hech qanday tugma yo'q, haqiqiy ma'lumot o'rnini bosmaydi.
 */

/* Oxirgi bosilgan karta ma'lumoti: qaysi manzil uchun (pathname). Faqat brauzerda; serverda va gidratsiyada — null */
let current: { path: string; data: NavPreviewData } | null = null;
const listeners = new Set<() => void>();

export function setNavPreview(path: string | null, data: NavPreviewData | null) {
  const next = path && data ? { path, data } : null;
  if (current?.path === next?.path && current?.data === next?.data) return;
  current = next;
  listeners.forEach((fn) => fn());
}

/** Shu manzil uchun bosilgan karta ma'lumoti bormi (AppFrame: bor bo'lsa — haqiqiy sahifa animatsiyasiz almashadi) */
export function navPreviewFor(path: string): NavPreviewData | null {
  return current?.path === path ? current.data : null;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useNavPreview(path: string): NavPreviewData | null {
  return useSyncExternalStore(
    subscribe,
    () => navPreviewFor(path),
    () => null,
  );
}

export function NavPreview({ data }: { data: NavPreviewData }) {
  if (data.kind === "listing") return <ListingPreview data={data} />;
  if (data.kind === "candidate") return <CandidatePreview data={data} />;
  return <VacancyPreview data={data} />;
}

/** Sahifa tuzilishi vacancy-detail.tsx bilan bir xil: orqaga qatori, sarlavha kartasi (yorliq, lavozim, maosh, ish beruvchi) */
export function VacancyPreview({ data }: { data: VacancyPreviewData }) {
  const { t } = useT();
  const plain = data.negotiable || (!data.salaryFrom && !data.salaryTo);
  return (
    <div className="container-app pb-24 pt-3 sm:pt-6 lg:pb-10" aria-busy="true" data-vacancy-preview>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="-ml-1 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-base font-medium text-muted-foreground">
          <ChevronLeft className="size-5" aria-hidden /> {t("easy.wizard.back")}
        </span>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6">
        <div className="min-w-0 space-y-4">
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <div className="p-4 sm:p-6">
              <p className="text-xs font-extrabold uppercase tracking-wider text-primary-ink">{t("jobs.detail.kicker")}</p>
              <p className="mt-1 break-words text-2xl font-extrabold leading-tight sm:text-3xl">{data.title}</p>
              <SalaryText
                from={data.salaryFrom}
                to={data.salaryTo}
                type={data.salaryType}
                negotiable={data.negotiable}
                className={`mt-1.5 block text-xl font-extrabold tabular sm:text-2xl ${plain ? "text-muted-foreground" : "text-primary-ink"}`}
              />
              {/* ro'yxatdagi kartalar — faqat faol e'lonlar: "Hozir ishchi qidirmoqda" sahifadagidek (LiveStatus'ning yengil nusxasi —
                  result-cards butun moduli har sahifaga tushmasin), sahifa kelganda qatorlar siljimaydi */}
              <p className="mt-2 flex items-center gap-2 text-base font-extrabold leading-tight text-destructive">
                <span className="relative inline-flex size-2.5 shrink-0 rounded-full bg-destructive" aria-hidden />
                <span className="min-w-0 truncate">{t("easy.card.hiring_now")}</span>
              </p>
              <div className="mt-4 flex items-center gap-3 border-t border-border pt-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-secondary text-lg font-bold uppercase text-foreground/70" aria-hidden>
                  {(data.company ?? data.title).trim().slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1">
                  {data.company ? <p className="truncate text-lg font-bold leading-tight">{data.company}</p> : <Skeleton className="h-5 w-40" />}
                  {data.place ? <p className="mt-0.5 truncate text-sm text-muted-foreground">{data.place}</p> : null}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-4 border-t border-border p-4 sm:grid-cols-4 sm:p-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-1.5">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-4 w-24" />
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2 rounded-2xl border border-border/70 bg-card p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-3" style={{ width: `${95 - i * 12}%` }} />
            ))}
          </div>
        </div>
        <div className="hidden lg:block">
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

/** Sahifa tuzilishi listing/[id]/page.tsx bilan bir xil: orqaga qatori, kartochka (yorliq, kasb, maosh, holat, odam qatori) */
export function ListingPreview({ data }: { data: ListingPreviewData }) {
  const { t, locale } = useT();
  return (
    <div className="container-narrow space-y-3 py-3 text-lg sm:py-8" aria-busy="true" data-listing-preview>
      <span className="-ml-1 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-base font-medium text-muted-foreground">
        <ChevronLeft className="size-5" aria-hidden /> {t("easy.wizard.back")}
      </span>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="p-4 sm:p-6">
          <p className="text-xs font-extrabold uppercase tracking-wider text-primary-ink">{t("easy.listing.title")}</p>
          <p className="mt-1 break-words text-2xl font-extrabold leading-tight sm:text-3xl">{data.title}</p>
          {data.salary ? (
            <p className="mt-1.5 text-xl font-extrabold text-primary-ink tabular">
              {formatMoney(data.salary, locale)} <span className="text-sm font-semibold text-muted-foreground">· {t("easy.listing.salary")}</span>
            </p>
          ) : null}
          {/* "Hozir ish qidirmoqda" (LiveStatus'ning yengil nusxasi) — kartada ko'rsatilgan bo'lsagina */}
          {data.seeking ? (
            <p className="mt-2 flex items-center gap-2 text-base font-extrabold leading-tight text-success">
              <span className="relative inline-flex size-2.5 shrink-0 rounded-full bg-success" aria-hidden />
              <span className="min-w-0 truncate">{t("easy.card.seeking_now")}</span>
            </p>
          ) : null}
          <div className="mt-4 flex items-center gap-3 border-t border-border pt-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-secondary text-lg font-bold uppercase text-foreground/70" aria-hidden>
              {data.name.trim().slice(0, 1)}
            </span>
            <div className="min-w-0">
              <p className="break-words text-lg font-bold leading-tight">{data.name}</p>
              <p className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{data.region ?? t("easy.location.whole_country")}</span>
              </p>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-4 border-t border-border p-4 sm:p-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-4 w-28" />
            </div>
          ))}
        </div>
      </div>
      <Skeleton className="h-36 rounded-2xl" />
    </div>
  );
}

/** Sahifa tuzilishi workers/[id]/page.tsx + CandidateHeader bilan bir xil: orqaga, sarlavha kartasi (avatar, ism, kasb, holat, joy) */
export function CandidatePreview({ data }: { data: CandidatePreviewData }) {
  const { t } = useT();
  const initial = data.name.trim().slice(0, 1);
  return (
    <div className="container-app py-4 pb-28 md:py-6 md:pb-8" aria-busy="true" data-candidate-preview>
      <span className="mb-3 inline-flex h-10 items-center gap-1 rounded-xl pr-3 text-sm font-medium text-muted-foreground">
        <ChevronLeft className="size-5" aria-hidden /> {t("workers.candidate.back")}
      </span>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_340px] md:gap-6">
        <div className="space-y-4">
          <div className="rounded-2xl border border-border/70 bg-card p-4 sm:p-5">
            <div className="flex items-start gap-4">
              <Avatar src={data.avatarUrl} fallback={initial} size="xl" alt="" />
              <div className="min-w-0 flex-1">
                <p className="text-xl font-bold sm:text-2xl">{data.name}</p>
                {data.title ? <p className="mt-0.5 text-md text-foreground/90">{data.title}</p> : null}
                {/* "Hozir ish qidirmoqda" (LiveStatus'ning yengil nusxasi) — kartada ko'rsatilgan bo'lsagina */}
                {data.seeking ? (
                  <p className="mt-2 flex items-center gap-2 text-base font-extrabold leading-tight text-success">
                    <span className="relative inline-flex size-2.5 shrink-0 rounded-full bg-success" aria-hidden />
                    <span className="min-w-0 truncate">{t("easy.card.seeking_now")}</span>
                  </p>
                ) : (
                  <Skeleton className="mt-2 h-6 w-40" />
                )}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
              {data.place ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-4" aria-hidden /> {data.place}
                </span>
              ) : null}
              {data.experience ? (
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="size-4" aria-hidden /> {data.experience}
                </span>
              ) : null}
            </div>
            <Skeleton className="mt-4 h-1.5 w-full" />
          </div>
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-border/70 bg-card p-5">
              <Skeleton className="mb-3 h-5 w-32" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="mt-2 h-4 w-5/6" />
            </div>
          ))}
        </div>
        <div className="hidden space-y-4 md:block">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
