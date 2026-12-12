"use client";

import Link from "next/link";
import { useTransition } from "react";
import { ArrowRight, Clock, Eye, Inbox, ListChecks, Send, Sparkles, Sprout, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { callAction } from "@/lib/action-call";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { WindowArtwork } from "@/features/home-windows/window-art";
import { chooseMode } from "../actions";
import type { AppMode } from "../mode";

/**
 * Boshqa rejimning bo'limi ochilganda — ochiq tushuntirish va tanlov (avtomatik almashtirilmaydi):
 *  - "search": ish izlovchi ishchilar qidiruviga (yoki aksincha) kirdi → "o'tish" yoki o'z bo'limiga qaytish;
 *  - "post": e'lon berishdan oldin "Siz ish qidiryapsizmi?" / "Sizga xodim kerakmi?" — tasdiqlagandan keyin forma.
 *    Bu oyna Instagram reklamasidan kelganlarning birinchi ekrani (ega, 2026-12-09: "xunuk ko'rinyapti") — shuning uchun
 *    umumiy rasm o'rniga navy sarlavha (bosh sahifa bilan bir uslub) va e'lon nima berishini aytadigan 3 ta qisqa band;
 *    ikkinchi tanlov — ikkinchi darajali tugma (asosiy amal bitta). Bandlardagi gaplar faqat haqiqatda bor narsa:
 *    2 qadamli forma, "Tajribam yo'q" varianti, kanal posti (telefon kanalda ko'rinmaydi), yordamchi, arizalar va chat.
 */
const POST_POINTS: Record<AppMode, { badge: LucideIcon; points: [LucideIcon, LucideIcon, LucideIcon] }> = {
  worker: { badge: Clock, points: [ListChecks, Sprout, Eye] },
  employer: { badge: Clock, points: [Sparkles, Inbox, Send] },
};
export function ModeGate({ variant, need, otherHref }: { variant: "search" | "post"; need: AppMode; otherHref: string }) {
  const { t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const other: AppMode = need === "worker" ? "employer" : "worker";
  const k =
    variant === "post"
      ? need === "worker"
        ? { title: "post_worker_title", desc: "post_worker_desc", yes: "post_worker_yes", no: "post_worker_no" }
        : { title: "post_vacancy_title", desc: "post_vacancy_desc", yes: "post_vacancy_yes", no: "post_vacancy_no" }
      : need === "employer"
        ? { title: "gate_workers_title", desc: "gate_workers_desc", yes: "gate_to_employer", no: "gate_back_jobs" }
        : { title: "gate_jobs_title", desc: "gate_jobs_desc", yes: "gate_to_worker", no: "gate_back_workers" };

  const pick = (mode: AppMode, to?: string) =>
    start(async () => {
      const res = await callAction(() => chooseMode(mode));
      if (!res.ok) {
        toast.error(t("common.errors.generic"));
        return;
      }
      // shu sahifada qolsa — server amali javobida o'zi yangilanadi (cookie o'zgardi), alohida refresh kerak emas
      if (to) router.push(to);
    });

  if (variant === "post") {
    const ns = need === "worker" ? "post_worker" : "post_vacancy";
    const { badge: BadgeIcon, points } = POST_POINTS[need];
    return (
      <div className="container-app py-4 pb-28 sm:py-10">
        <section aria-labelledby="mode-gate-title" className="mx-auto max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="hero-navy px-5 pb-6 pt-5 sm:px-6 sm:pt-6">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-navy-line px-3 py-1 text-sm font-medium text-navy-muted">
              <BadgeIcon className="size-4 shrink-0" aria-hidden />
              {t(`easy.mode.${ns}_badge`)}
            </p>
            <h1 id="mode-gate-title" className="mt-4 text-3xl font-semibold leading-tight tracking-tight">
              {t(`easy.mode.${k.title}`)}
            </h1>
            <p className="mt-2 text-base leading-snug text-navy-muted">{t(`easy.mode.${k.desc}`)}</p>
          </div>
          <ul className="space-y-4 px-5 py-5 sm:px-6">
            {points.map((Icon, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-ink" aria-hidden>
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0 pt-0.5">
                  <span className="block font-semibold leading-snug">{t(`easy.mode.${ns}_b${i + 1}_title`)}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{t(`easy.mode.${ns}_b${i + 1}_desc`)}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="grid gap-1 border-t border-border px-5 pb-4 pt-4 sm:px-6">
            <Button type="button" size="xl" fullWidth className="h-auto min-h-14 whitespace-normal py-2 text-lg leading-tight" loading={pending} onClick={() => pick(need)}>
              {t(`easy.mode.${k.yes}`)}
            </Button>
            <Button type="button" variant="ghost" fullWidth className="h-auto min-h-11 whitespace-normal text-muted-foreground" disabled={pending} onClick={() => pick(other, otherHref)}>
              {t(`easy.mode.${k.no}`)}
              <ArrowRight className="size-4 shrink-0" aria-hidden />
            </Button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="container-app py-6 sm:py-10">
      <section aria-labelledby="mode-gate-title" className="mx-auto max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="aspect-[16/9] w-full bg-primary-soft" aria-hidden>
          <WindowArtwork art={need === "worker" ? "jobs" : "workers"} />
        </div>
        <div className="space-y-3 p-5 sm:p-6">
          <h1 id="mode-gate-title" className="text-2xl font-extrabold leading-tight">
            {t(`easy.mode.${k.title}`)}
          </h1>
          <p className="text-base leading-snug text-muted-foreground">{t(`easy.mode.${k.desc}`)}</p>
          <div className="grid gap-2 pt-2">
            <Button type="button" size="xl" fullWidth className="h-auto min-h-14 whitespace-normal py-2 text-lg leading-tight" loading={pending} onClick={() => pick(need)}>
              {t(`easy.mode.${k.yes}`)}
            </Button>
            <Button asChild size="xl" variant="outline" fullWidth className="h-auto min-h-14 whitespace-normal py-2 text-lg leading-tight">
              <Link href={otherHref}>{t(`easy.mode.${k.no}`)}</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
