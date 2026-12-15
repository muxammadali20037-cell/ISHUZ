"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { AiJobCard, AiWorkerCard, type CardImage } from "@/features/find/components/ai-cards";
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

/** Bosh ekrandagi eng yangi haqiqiy e'lonlar (rolga mos) va "Barcha vakansiyalar (N)"; yo'q yoki xato — bo'lim ko'rinmaydi */
export function Latest({ promise }: { promise: Promise<HomeLatest | null> }) {
  const { t } = useT();
  const data = use(promise);
  if (!data) return null;
  const jobs = data.mode === "jobs";
  return (
    <section aria-labelledby="home-latest" className="space-y-3" data-home-latest={data.mode}>
      {/* ega (2026-12-15): «Yangi mos e'lonlar» — rolga mos: ish izlovchiga vakansiyalar, ish beruvchiga ishchilar */}
      <h2 id="home-latest" className="text-xl font-extrabold">
        {t("easy.guided.home.latest_title")}
      </h2>
      {/* 2026-12-01 (ega: "professional emas"): kompyuterda 6 ta, uch ustunda (ish e'lonlari sayti kabi); telefonda 3 ta */}
      <CardList list={data.list} saved={data.saved} limit={6} wide />
      <Link
        href={data.allHref}
        prefetch={false}
        className="press flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-base font-bold text-primary-ink hover:border-primary/50 lg:mx-auto lg:w-fit lg:px-10"
        data-track="search_all"
        data-home-all
      >
        {t(jobs ? "easy.guided.home.all_jobs" : "easy.guided.home.all_workers", { count: data.list.total })}
        <ArrowRight className="size-5 shrink-0" aria-hidden />
      </Link>
    </section>
  );
}
