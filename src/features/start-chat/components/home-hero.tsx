"use client";

import { use, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Landmark } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { usePlace } from "@/features/find/components/result-cards";
import { formatMoney, formatMoneyShort } from "@/lib/format/core";
import type { HomeLatest } from "../home";
import type { HeroImage } from "../hero";

/**
 * Ko'k oyna o'rniga «qiziqarli nimadir» (ega, 2026-12-24: «rasmmi, videomi?»; uch namunadan — «A, B, C ni birlashtirib chiqar»):
 *  - fon: kasb rasmlari almashib turadi (sekin yaqinlashish — video kabi, lekin yengil), burchakda kasb nomi;
 *  - qidiruv ostida: eng yangi haqiqiy e'lonlar qatori o'zi suriladi, tepada jami soni;
 *  - undan keyin: kasb rasmlari kartochkalari (bosilsa — o'sha kasb qidiriladi).
 * Hammasi bazadagi haqiqiy ma'lumot: tayyor kasb rasmlari va haqiqiy e'lonlar; hech narsa o'ylab topilmaydi.
 */
const SWAP_MS = 5000;

function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduce(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return reduce;
}

/** A — fon: kasb rasmlari almashadi; faqat joriy va keyingisi yuklanadi (qolganlari navbati kelganda) */
export function HeroPhotos({ images, onPick }: { images: HeroImage[]; onPick: (q: string) => void }) {
  const { name } = useT();
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (images.length < 2 || reduce) return;
    const id = window.setInterval(() => setI((x) => (x + 1) % images.length), SWAP_MS);
    return () => window.clearInterval(id);
  }, [images.length, reduce]);
  const cur = images[i];
  if (!cur) return null;
  const next = (i + 1) % images.length;
  return (
    <>
      <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden data-hero-photos>
        {images.map((img, k) =>
          k === i || k === next ? (
            <Image
              key={img.url}
              src={img.url}
              alt=""
              fill
              sizes="(min-width: 1024px) 1100px, 100vw"
              priority={k === 0}
              className={cn("object-cover transition-opacity duration-1000", k === i ? "hero-zoom opacity-100" : "opacity-0")}
            />
          ) : null,
        )}
        {/* matn o'qilishi uchun: pastga qarab to'q ko'k */}
        <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/85 to-primary/20" />
      </div>
      <button
        type="button"
        onClick={() => onPick(name(cur))}
        className="press absolute right-3 top-3 inline-flex min-h-9 items-center gap-1 rounded-full bg-foreground/55 px-3 text-sm font-semibold text-primary-foreground hover:bg-foreground/70 sm:right-5 sm:top-5"
        data-hero-photo-name
      >
        {name(cur)} <ChevronRight className="size-4" aria-hidden />
      </button>
    </>
  );
}

/** B — qidiruv ostida: «Hozir N ta vakansiya» va eng yangi e'lonlar o'zi suriladigan qatorda (bosilsa — e'lon) */
export function HeroLive({ promise }: { promise: Promise<HomeLatest | null> }) {
  const { t, name, locale } = useT();
  const place = usePlace();
  const reduce = useReducedMotion();
  const data = use(promise);
  if (!data) return null;
  const jobs = data.mode === "jobs";
  const items = jobs
    ? data.list.jobs.map((j) => ({
        id: j.id,
        href: `/jobs/${j.slug}`,
        title: j.title,
        meta: [j.salary_from || j.salary_to ? formatMoneyShort(j.salary_from ?? j.salary_to ?? 0, locale) : null, place(j, j.is_remote)].filter(Boolean).join(" · "),
      }))
    : data.list.workers.map((w) => ({
        id: w.id,
        href: `/listing/${w.id}`,
        title: w.profession_name_uz ? name({ name_uz: w.profession_name_uz, name_ru: w.profession_name_ru ?? w.profession_name_uz, name_en: w.profession_name_en }) : (w.headline ?? ""),
        meta: place(w, false),
      }));
  if (!items.length) return null;
  // cheksiz surilish: ro'yxat ikki marta, yarmigacha surilib boshiga qaytadi (harakat o'chirilgan bo'lsa — oddiy qator)
  const loop = reduce ? items : [...items, ...items];
  return (
    <div className="mt-5" data-hero-live>
      <p className="flex items-center gap-2 text-base font-semibold">
        <span className="relative flex size-2.5" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-highlight opacity-75" />
          <span className="relative inline-flex size-2.5 rounded-full bg-highlight" />
        </span>
        {t(jobs ? "easy.guided.home.hero_live_jobs" : "easy.guided.home.hero_live_workers", { count: data.list.total })}
      </p>
      <div className={cn("-mx-4 mt-3 sm:-mx-6 lg:mx-0", reduce ? "overflow-x-auto" : "overflow-hidden")}>
        <ul className={cn("flex w-max gap-2 px-4 sm:px-6 lg:px-0", !reduce && "hero-marquee hover:[animation-play-state:paused]")}>
          {loop.map((it, k) => (
            <li key={`${it.id}-${k}`} aria-hidden={k >= items.length || undefined}>
              <Link
                href={it.href}
                prefetch={false}
                tabIndex={k >= items.length ? -1 : undefined}
                className="press block max-w-64 rounded-2xl bg-primary-hover px-3.5 py-2 ring-1 ring-inset ring-primary-foreground/20 hover:bg-primary-hover/80"
                data-hero-live-item
              >
                <span className="block truncate text-sm font-bold">{it.title}</span>
                {it.meta ? <span className="block truncate text-xs text-primary-foreground">{it.meta}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** C — qidiruv ostida: kasb rasmlari kartochkalari (yon tomonga suriladi), bosilsa — o'sha kasb qidiriladi */
export function HeroCards({ images, onPick, govTotal = 0 }: { images: HeroImage[]; onPick: (q: string) => void; govTotal?: number }) {
  const { t, locale, name } = useT();
  if (!images.length && govTotal <= 0) return null;
  // davlat bazasidagi vakansiyalar — qatorda birinchi alohida panel (ega, 2026-12-25: «rasmlar qatorida davlat tashkilotlarida
  // ish ma'nosida ko'rinib tursin»); rasm o'rnida bino belgisi (gerb emas), soni — haqiqiy (gov_vacancies)
  const gov = govTotal > 0;
  return (
    <ul className="-mx-4 mt-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden" data-hero-cards>
      {gov ? (
        // ega (25.12, skrinshot): «joylashuv xunuk» — katta qora belgi ikki qatorga tushib, so'z o'rtasidan bo'linardi. Endi
        // boshqa kartochkalar kabi (ega tanlovi — B, ko'k): pastda soya ostida oq nom (so'z bo'linmaydi), tepada sariq son, fonda bino belgisi
        <li className="w-[29%] shrink-0 snap-start sm:w-32 lg:w-auto">
          <Link
            href="/davlat-vakansiyalar"
            prefetch={false}
            className="press group relative block aspect-square w-full overflow-hidden rounded-2xl bg-gradient-to-br from-primary-hover to-primary text-primary-foreground ring-1 ring-inset ring-primary-foreground/25"
            data-hero-gov
          >
            <Landmark className="absolute right-1.5 top-1.5 size-1/2 text-primary-foreground/25 transition-transform duration-300 group-hover:scale-110" strokeWidth={1.75} aria-hidden />
            <span className="absolute left-2 top-2 whitespace-nowrap rounded-full bg-highlight px-2 py-0.5 text-xs font-extrabold tabular text-highlight-foreground" data-hero-gov-count>
              {formatMoney(govTotal, locale, { withCurrency: false })}
            </span>
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-foreground/85 via-foreground/40 to-transparent px-2 pb-1.5 pt-6 text-left text-sm font-bold leading-tight text-primary-foreground [overflow-wrap:normal] [word-break:keep-all]">
              {t("easy.gov.tile_title")}
            </span>
          </Link>
        </li>
      ) : null}
      {images.slice(0, gov ? 7 : 8).map((img, k) => (
        <li key={img.url} className={cn("w-[29%] shrink-0 snap-start sm:w-32 lg:w-auto", k >= (gov ? 5 : 6) && "lg:hidden")}>
          <button
            type="button"
            onClick={() => onPick(name(img))}
            className="press group relative block aspect-square w-full overflow-hidden rounded-2xl bg-primary-foreground/10 ring-1 ring-inset ring-primary-foreground/25"
            data-hero-card
          >
            <Image src={img.url} alt="" fill sizes="(min-width: 1024px) 180px, 30vw" className="object-cover transition-transform duration-300 group-hover:scale-105" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-foreground/85 via-foreground/40 to-transparent px-2 pb-1.5 pt-6 text-left text-sm font-bold leading-tight text-primary-foreground">
              {name(img)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
