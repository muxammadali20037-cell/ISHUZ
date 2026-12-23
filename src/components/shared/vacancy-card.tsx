"use client";

import Link from "next/link";
import { MapPin, Clock, CalendarDays, FileCheck2, Utensils, BadgeCheck, Bookmark, Wifi, Landmark, BriefcaseBusiness } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { formatWorkTime, formatRelative } from "@/lib/format/core";
import { cn } from "@/lib/utils";
import type { Enums } from "@/types/database.types";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SalaryText } from "./salary-text";
import { vacancyPreviewAttr } from "./nav-preview-data";
import { LiveStatus } from "@/features/find/components/result-cards";

/** search_vacancies RPC qatori bilan mos (kerakli maydonlar) */
export interface VacancyCardData {
  id: string;
  slug: string;
  title: string;
  company_name: string | null;
  company_logo_url: string | null;
  company_verified: boolean | null;
  region_name_uz: string | null;
  region_name_ru: string | null;
  district_name_uz: string | null;
  district_name_ru: string | null;
  is_remote: boolean;
  salary_from: number | null;
  salary_to: number | null;
  salary_type: Enums<"salary_type">;
  salary_negotiable: boolean;
  employment_type: Enums<"employment_type">;
  schedule: Enums<"work_schedule">;
  work_time_from: string | null;
  work_time_to: string | null;
  work_format: Enums<"work_format">;
  benefits: string[] | null;
  published_at: string | null;
  match_score: number | null;
  is_saved: boolean | null;
  has_applied: boolean | null;
  is_featured?: boolean | null;
  /** Tasdiqlangan davlat tashkiloti vakansiyasi */
  is_government?: boolean | null;
  /** Imkoniyat turi (oddiy ishdan boshqasi kartada ko'rsatiladi) */
  opportunity_type?: Enums<"opportunity_type"> | null;
  /** false — haq to'lanmaydi (faqat stajirovka/amaliyot/shogirdlik) */
  is_paid?: boolean | null;
  /** soha (kartadagi soha belgisi) va talab qilinadigan tajriba (oy; 0 — tajribasiz) */
  category_slug?: string | null;
  experience_min_months?: number | null;
}

export function VacancyCard({
  vacancy: v,
  onToggleSave,
  saving,
  className,
}: {
  vacancy: VacancyCardData;
  onToggleSave?: (id: string, next: boolean) => void;
  saving?: boolean;
  className?: string;
}) {
  const { t, tEnum, locale } = useT();
  const region = locale === "ru" ? v.region_name_ru : v.region_name_uz;
  const district = locale === "ru" ? v.district_name_ru : v.district_name_uz;
  const location = v.is_remote ? t("enums.employment_type.remote") : [district, region].filter(Boolean).join(", ");
  const time = v.work_time_from && v.work_time_to ? `${formatWorkTime(v.work_time_from)}–${formatWorkTime(v.work_time_to)}` : null;
  // talab qilinadigan tajriba (0 — tajribasiz); qadamlar qidiruv kartasi bilan bir xil
  const expStep = [60, 36, 24, 12, 6].find((m) => (v.experience_min_months ?? 0) >= m) ?? 6;
  const experience =
    v.experience_min_months == null ? null : v.experience_min_months === 0 ? t("easy.card.no_experience") : t("easy.card.experience", { value: tEnum("experience_min_months", String(expStep)) });

  return (
    <article className={cn("relative rounded-2xl border border-border/70 bg-card p-4 shadow-sm transition-shadow hover:shadow-md", v.is_featured && "border-primary/40", className)}>
      {/* ro'yxatda oldindan yuklash yo'q (2026-12-03): varaqlaganda har karta uchun so'rov va tahlil asosiy oqimni band qilib,
          telefonda silliqlik yo'qolardi (va internet sarflanardi). Bosilganda NavProgress skeleti baribir darhol chiqadi */}
      <Link
        href={`/jobs/${v.slug}`}
        prefetch={false}
        // bosilgan zahoti vakansiya sahifasi shu ma'lumot bilan ochiladi (nav-preview.tsx)
        {...vacancyPreviewAttr({ title: v.title, company: v.company_name, place: location || null, salaryFrom: v.salary_from, salaryTo: v.salary_to, salaryType: v.salary_type, negotiable: v.salary_negotiable })}
        className="absolute inset-0 rounded-2xl"
        aria-label={v.title}
      />
      <div className="flex items-start gap-3">
        <Avatar src={v.company_logo_url} fallback={(v.company_name ?? v.title).slice(0, 2)} square size="lg" alt="" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            {/* o'ngdagi «Saqlash» tugmasi (absolute) ostiga uzun so'z kirib ketmasin — unga joy qoldiriladi */}
            <h3 className={cn("line-clamp-2 break-words text-base font-semibold leading-snug", onToggleSave && "pr-8")}>{v.title}</h3>
          </div>
          <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-muted-foreground">
            {v.company_name ?? t("common.role.employer")}
            {v.company_verified ? <BadgeCheck className="size-4 shrink-0 text-primary-ink" aria-label={t("common.labels.verified")} /> : null}
          </p>
          {/* qizil "Hozir ishchi qidirmoqda" (ega, 2026-11-18/19) — bu kartalarda faqat faol vakansiyalar */}
          <LiveStatus kind="hiring" wrap className="mt-1 text-sub" />
          {v.is_government ? (
            <Badge variant="primary" size="sm" className="mt-1 gap-1">
              <Landmark className="size-3.5" /> {t("jobs.government.badge")}
            </Badge>
          ) : null}
        </div>
      </div>

      <div className="mt-3">
        <SalaryText
          from={v.salary_from}
          to={v.salary_to}
          type={v.salary_type}
          negotiable={v.salary_negotiable}
          className={v.salary_negotiable || (!v.salary_from && !v.salary_to) ? "text-md text-muted-foreground" : "inline-block rounded-lg bg-primary-soft px-2.5 py-0.5 text-md font-bold text-primary-ink"}
        />
      </div>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {location ? (
          <span className="inline-flex items-center gap-1">
            {v.is_remote ? <Wifi className="size-4" /> : <MapPin className="size-4" />}
            {location}
          </span>
        ) : null}
        {time ? (
          <span className="inline-flex items-center gap-1">
            <Clock className="size-4" /> {time}
          </span>
        ) : null}
        {/* grafik "kelishiladi" bo'lsa yozilmaydi — maosh ham "Kelishiladi" bo'lsa kartada ikki marta chiqardi (qidiruv kartasi bilan bir xil) */}
        {v.schedule !== "negotiable" ? (
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-4" /> {tEnum("work_schedule", v.schedule)}
          </span>
        ) : null}
        {experience ? (
          <span className="inline-flex items-center gap-1">
            <BriefcaseBusiness className="size-4" /> {experience}
          </span>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Badge variant={v.work_format === "official" ? "primary" : "default"}>
          <FileCheck2 /> {tEnum("work_format", v.work_format)}
        </Badge>
        {v.opportunity_type && v.opportunity_type !== "job" ? <Badge variant="primary">{tEnum("opportunity_type", v.opportunity_type)}</Badge> : null}
        {v.is_paid === false ? <Badge variant="warning">{t("jobs.card.unpaid")}</Badge> : null}
        <Badge>{tEnum("employment_type", v.employment_type)}</Badge>
        {v.benefits?.includes("food") ? (
          <Badge variant="success">
            <Utensils /> {t("enums.benefit_food")}
          </Badge>
        ) : null}
        {v.has_applied ? <Badge variant="success">{t("enums.application_status.sent")}</Badge> : null}
        <span className="ml-auto text-xs text-muted-foreground">{formatRelative(v.published_at, locale)}</span>
      </div>

      {onToggleSave ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="absolute right-2 top-2 z-10"
          aria-pressed={!!v.is_saved}
          aria-label={t("common.nav.saved")}
          disabled={saving}
          onClick={(e) => {
            e.preventDefault();
            onToggleSave(v.id, !v.is_saved);
          }}
        >
          <Bookmark className={cn("size-5", v.is_saved && "fill-primary text-primary-ink")} />
        </Button>
      ) : null}
    </article>
  );
}
