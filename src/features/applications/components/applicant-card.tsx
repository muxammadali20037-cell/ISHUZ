"use client";

import { useState } from "react";
import Link from "next/link";
import { MoreVertical, ListChecks, CalendarClock, XCircle, Briefcase, Clock, UserX, Phone, ChevronRight } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { initials, shortName, formatRelative } from "@/lib/format/core";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EMPLOYER_NEXT_STATUSES, type EmployerApplicationItem } from "../types";
import { ApplicationStatusBadge } from "./status-badge";
import { StatusSheet, type SheetStatus } from "./status-sheet";
import { InterviewSheet } from "./interview-sheet";
import { useStatusChange } from "./use-status-change";

/** Ish beruvchi pipeline'idagi nomzod kartasi + tezkor amallar */
export function ApplicantCard({
  item,
  canAct,
  className,
  selection,
}: {
  item: EmployerApplicationItem;
  canAct: boolean;
  className?: string;
  /** Ommaviy tanlash rejimi: kartani bosish tanlaydi (havolaga o'tmaydi) */
  selection?: { selected: boolean; onToggle: () => void };
}) {
  const { t, tEnum, locale } = useT();
  const { pending, run } = useStatusChange({ applicationId: item.id, vacancyId: item.vacancy_id });
  const [sheet, setSheet] = useState<SheetStatus | null>(null);
  const c = item.candidate;
  const href = `/employer/vacancies/${item.vacancy_id}/applications/${item.id}`;
  const name = c ? shortName(c.first_name, c.last_initial) : t("applications.pipeline.candidate_hidden");
  const next = EMPLOYER_NEXT_STATUSES[item.status];
  const quick = (["shortlisted", "interview", "rejected"] as const).filter((s) => next.includes(s));

  return (
    <article className={cn("relative rounded-2xl border border-border/70 bg-card p-4 shadow-sm transition-shadow hover:shadow-md", item.status === "sent" && "border-primary/40", selection?.selected && "border-primary ring-2 ring-primary/30", className)}>
      {selection ? (
        <button type="button" onClick={selection.onToggle} className="absolute inset-0 z-20 rounded-2xl" aria-pressed={selection.selected} aria-label={name}>
          <span className={cn("absolute right-3 top-3 flex size-6 items-center justify-center rounded-md border-2 text-xs font-bold", selection.selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card")}>
            {selection.selected ? "✓" : ""}
          </span>
        </button>
      ) : (
        <Link href={href} className="absolute inset-0 rounded-2xl" aria-label={name} />
      )}
      <div className="flex items-start gap-3">
        {c ? <Avatar src={c.avatar_url} fallback={initials(c.first_name, c.last_initial)} size="lg" alt="" /> : <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground"><UserX className="size-6" /></div>}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className={cn("truncate text-base font-semibold", !c && "text-muted-foreground")}>{name}</h3>
            <div className="flex shrink-0 items-center gap-1">
              {canAct && quick.length ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon-sm" className="relative z-10 -mr-2" aria-label={t("applications.pipeline.actions")} disabled={pending}>
                      <MoreVertical className="size-5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {quick.includes("shortlisted") ? (
                      <DropdownMenuItem onSelect={() => void run("shortlisted")}>
                        <ListChecks /> {t("applications.pipeline.quick_shortlist")}
                      </DropdownMenuItem>
                    ) : null}
                    {quick.includes("interview") ? (
                      <DropdownMenuItem onSelect={() => setSheet("interview")}>
                        <CalendarClock /> {t("applications.pipeline.quick_interview")}
                      </DropdownMenuItem>
                    ) : null}
                    {quick.includes("rejected") ? (
                      <DropdownMenuItem destructive onSelect={() => setSheet("rejected")}>
                        <XCircle /> {t("applications.pipeline.quick_reject")}
                      </DropdownMenuItem>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>
          </div>
          {c?.headline ? <p className="truncate text-sm text-foreground/90">{c.headline}</p> : null}
          {c ? (
            <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Briefcase className="size-3.5" /> {tEnum("experience_level", c.experience_level)}
            </p>
          ) : null}
        </div>
      </div>

      {item.cover_message ? <p className="mt-3 line-clamp-2 text-sm text-foreground/80">{item.cover_message}</p> : <p className="mt-3 text-sm text-muted-foreground">{t("applications.pipeline.no_cover")}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <ApplicationStatusBadge status={item.status} label={item.status === "sent" ? t("applications.pipeline.filter_sent") : undefined} />
        <span className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="size-3.5" />
          {t("applications.pipeline.applied_at", { time: formatRelative(item.created_at, locale) })}
        </span>
      </div>

      {/* Ega (2026-12-12): "ustiga bossa ochilib bog'lanish ko'rinadi — ko'pchilik ochish kerakligini tushunmayapti, tugma qo'sh".
          Karta baribir bosiladi; tugmalar — ko'rinadigan yo'l: kontakt (telefon/Telegram) va to'liq tafsilot. */}
      {selection ? null : (
        <div className="relative z-10 mt-3 grid grid-cols-2 gap-2" data-applicant-actions>
          {c ? (
            <Button asChild size="sm">
              <Link href={`${href}#contact`} data-track="applicant_open" data-track-to="contact">
                <Phone className="size-4" /> {t("applications.pipeline.contact")}
              </Link>
            </Button>
          ) : null}
          <Button asChild size="sm" variant="outline" className={cn(!c && "col-span-2")}>
            <Link href={href} data-track="applicant_open" data-track-to="details">
              {t("applications.pipeline.open")} <ChevronRight className="size-4" />
            </Link>
          </Button>
        </div>
      )}

      {sheet === "interview" ? (
        <InterviewSheet applicationId={item.id} vacancyId={item.vacancy_id} open onOpenChange={(o) => !o && setSheet(null)} />
      ) : sheet ? (
        <StatusSheet key={sheet} status={sheet} open onOpenChange={(o) => !o && setSheet(null)} onSubmit={(note) => run(sheet, note)} pending={pending} />
      ) : null}
    </article>
  );
}
