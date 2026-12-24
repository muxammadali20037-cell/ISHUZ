"use client";

import { use } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { AiJobCard, AiWorkerCard, type CardImage } from "@/features/find/components/ai-cards";
import { useListingPreview, usePlace, usePosted, type JobCardData, type WorkerCardData } from "@/features/find/components/result-cards";
import { SalaryText } from "@/components/shared/salary-text";
import { SaveButton } from "@/features/saved/components/save-button";
import { vacancyPreviewAttr } from "@/components/shared/nav-preview-data";
import { vacancyPhotoUrl } from "@/features/post/photo";
import type { QuickList } from "@/features/find/quick-types";
import type { HomeLatest } from "../home";

/** E'lon kartalari ro'yxati: bosh sahifadagi eng yangi e'lonlar (`wide` — to'r) va chatdagi natijalar */
export function CardList({ list, saved, limit, wide }: { list: QuickList; saved: string[]; limit: number; wide?: boolean }) {
  // rasm bilan (ega, 2026-11-22: "ilovada ham rasm bilan ko'rinsin"): haqiqiy ish joyi surati, bo'lmasa — AI e'lon rasmi
  const jobImage = (id: string): CardImage | null => {
    const photo = vacancyPhotoUrl(list.photos[id]);
    if (photo) return { src: photo, ai: false };
    const ai = list.aiImages?.[id];
    return ai ? { src: ai, ai: true } : null;
  };
  const workerImage = (id: string): CardImage | null => (list.aiImages?.[id] ? { src: list.aiImages[id]!, ai: true } : null);
  return (
    // bosh sahifa to'ri (wide): kartalar cho'ziladi — bir qatorda bir xil balandlik; rasm (yoki soha belgisi) — sarlavha yonida
    // kichik plitada (ega, 2026-12-02: "tartibli emas" — B varianti, ixcham)
    <ul className={cn("grid grid-cols-1 gap-3", wide && "sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 max-sm:[&>li:nth-child(n+4)]:hidden")} data-guided-cards>
      {list.jobs.slice(0, limit).map((job) => (
        <li key={job.id}>
          <AiJobCard job={job} saved={saved.includes(job.id)} image={jobImage(job.id)} thumb={wide} />
        </li>
      ))}
      {list.workers.slice(0, limit).map((w) => (
        <li key={w.id}>
          <AiWorkerCard worker={w} saved={saved.includes(w.id)} image={workerImage(w.id)} thumb={wide} />
        </li>
      ))}
    </ul>
  );
}

/**
 * Bosh ekrandagi eng yangi haqiqiy e'lonlar (rolga mos) — yangi dizayn (ega, 2026-12-23: «pasti A bo'lsin»): sarlavha va
 * o'ngda «Hammasi», ostida ixcham kartalar (lavozim, kompaniya · joy, maosh, sana; rasm va katta tugmalarsiz — butun karta
 * bosiladi). Yo'q yoki xato — bo'lim ko'rinmaydi.
 */
export function Latest({ promise }: { promise: Promise<HomeLatest | null> }) {
  const { t } = useT();
  const data = use(promise);
  if (!data) return null;
  const jobs = data.mode === "jobs";
  return (
    <section aria-labelledby="home-latest" className="space-y-3" data-home-latest={data.mode}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="home-latest" className="text-xl font-extrabold tracking-tight">
          {t(jobs ? "easy.guided.home.latest_jobs" : "easy.guided.home.latest_workers")}
        </h2>
        <Link
          href={data.allHref}
          prefetch={false}
          className="press -mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-2 text-base font-bold text-primary-ink hover:bg-secondary"
          data-track="search_all"
          data-home-all
          aria-label={t(jobs ? "easy.guided.home.all_jobs" : "easy.guided.home.all_workers", { count: data.list.total })}
        >
          {t("easy.guided.home.all_short")}
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      </div>
      {/* telefonda 4 ta, kompyuterda 6 ta (uch ustun) */}
      <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 max-sm:[&>li:nth-child(n+5)]:hidden" data-guided-cards>
        {data.list.jobs.slice(0, 6).map((job) => (
          <li key={job.id}>
            <CompactJob job={job} saved={data.saved.includes(job.id)} />
          </li>
        ))}
        {data.list.workers.slice(0, 6).map((w) => (
          <li key={w.id}>
            <CompactWorker worker={w} saved={data.saved.includes(w.id)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

// ixcham karta: oq, ingichka chegara, soyasiz; sarlavha havolasi butun kartani qoplaydi, «Saqlash» — uning ustida
const compactCls = "group relative flex h-full flex-col rounded-2xl border border-border bg-card px-4 py-3.5 transition-colors hover:border-primary/40 focus-within:border-primary/50";
const coverCls = "after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring group-hover:text-primary-ink";

function CompactJob({ job, saved }: { job: JobCardData; saved: boolean }) {
  const place = usePlace();
  const posted = usePosted();
  const negotiable = job.salary_negotiable || (!job.salary_from && !job.salary_to);
  const when = posted(job.published_at);
  return (
    <article className={compactCls} data-ai-card="job" data-compact-card>
      <div className="flex items-start gap-2">
        <h3 className="min-w-0 flex-1 break-words text-base font-extrabold leading-snug">
          <Link
            href={`/jobs/${job.slug}`}
            prefetch={false}
            {...vacancyPreviewAttr({ title: job.title, company: job.employer_name, place: place(job, job.is_remote), salaryFrom: job.salary_from, salaryTo: job.salary_to, salaryType: job.salary_type, negotiable: job.salary_negotiable })}
            className={coverCls}
            data-ai-card-link
          >
            {job.title}
          </Link>
        </h3>
        <SaveButton kind="vacancy" id={job.id} initial={saved} label={job.title} variant="ghost" className="relative z-10 -mr-2 -mt-2 shrink-0" />
      </div>
      <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground" data-ai-card-place>
        {[job.employer_name, place(job, job.is_remote)].filter(Boolean).join(" · ")}
      </p>
      <div className="mt-auto flex items-end justify-between gap-2 pt-2">
        <SalaryText
          from={job.salary_from}
          to={job.salary_to}
          type={job.salary_type}
          negotiable={job.salary_negotiable}
          className={cn("min-w-0", negotiable ? "text-sm font-semibold text-muted-foreground" : "text-base font-extrabold text-foreground")}
        />
        {when ? <span className="shrink-0 text-xs font-medium text-muted-foreground">{when}</span> : null}
      </div>
    </article>
  );
}

function CompactWorker({ worker, saved }: { worker: WorkerCardData; saved: boolean }) {
  const { name } = useT();
  const place = usePlace();
  const listingPreview = useListingPreview();
  const profession = worker.profession_name_uz
    ? name({ name_uz: worker.profession_name_uz, name_ru: worker.profession_name_ru ?? worker.profession_name_uz, name_en: worker.profession_name_en })
    : (worker.headline ?? "");
  const fullName = `${worker.first_name}${worker.last_initial ? ` ${worker.last_initial}.` : ""}`;
  return (
    <article className={compactCls} data-ai-card="worker" data-compact-card>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-base font-extrabold leading-snug">
            <Link href={`/listing/${worker.id}`} prefetch={false} {...listingPreview(worker, profession)} className={coverCls} data-ai-card-link>
              {profession || fullName}
            </Link>
          </h3>
          {profession ? <p className="text-sm font-semibold">{fullName}</p> : null}
        </div>
        <SaveButton kind="worker" id={worker.id} initial={saved} label={fullName} variant="ghost" className="relative z-10 -mr-2 -mt-2 shrink-0" />
      </div>
      <p className="mt-auto pt-1.5 text-sm text-muted-foreground" data-ai-card-place>
        {place(worker, worker.remote_ok)}
      </p>
    </article>
  );
}
