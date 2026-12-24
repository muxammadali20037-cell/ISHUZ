import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import { requireSession } from "@/features/auth/session";
import { getMode } from "@/features/mode/server";
import { Shell } from "@/components/shared/shell";
import { getMyListings, getStillLookingAsked } from "@/features/cabinet/queries";
import { getMyMasterListings } from "@/features/masters/queries";
import { MyListingsSection } from "@/features/cabinet/components/my-listings";
import { StillLookingCard } from "@/features/cabinet/components/still-looking-card";
import { LISTING_BUCKETS, bucketHref, masterBucket, parseBucket, vacancyBucket, workerBucket } from "@/features/cabinet/listing-buckets";
import { RoleSwitchRow } from "@/features/landing/role-switch-row";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("easy.home2.my_listings"), robots: { index: false } };
}

/**
 * /cabinet/elonlar — "E'lonlarim" (pastki menyuning 3-bo'limi). Ega (2026-12-14, «Final UX redesign»): to'rtta holat —
 * Faol · To'xtatilgan · Yakunlangan · Qoralama (?holat=…, JS'siz oddiy havolalar), har birida soni. Har e'lon kartasida —
 * nomi, joylashuvi, holati, ko'rishlar, murojaatlar va «⋮» menyu. Yangi e'lon — sarlavha yonidagi bitta tugma.
 */
export default async function MyListingsPage({ searchParams }: { searchParams: Promise<{ holat?: string | string[] }> }) {
  const session = await requireSession("/cabinet/elonlar");
  const [{ t }, mine, allMasters, mode, sp, asked] = await Promise.all([getT(), getMyListings(session), getMyMasterListings(session.userId), getMode(), searchParams, getStillLookingAsked(session.userId)]);
  // rollar aralashmaydi (ega, 2026-11-20): ish beruvchi rejimida faqat vakansiyalar, ish izlovchida — o'zi haqidagi va
  // usta e'lonlari (rejim hali tanlanmagan bo'lsa — hammasi)
  const employer = mode === "employer";
  const worker = mode === "worker";
  const workers = employer ? [] : mine.workers;
  const vacancies = worker ? [] : mine.vacancies;
  const masters = employer ? [] : allMasters;
  const bucket = parseBucket(sp.holat);
  // 0104: «Hali ish qidiryapsizmi?» — savol bor, javob yo'q va qidiruvda ko'rinib turgan ishchi e'loni bor
  const listedWorkers = workers.filter((w) => w.status === "listed").length;
  const askStillLooking = asked && listedWorkers > 0;

  const inBucket = {
    workers: (b: string) => workers.filter((w) => workerBucket({ status: w.status, listedUntil: w.listedUntil, moderationState: w.moderation.state, paused: w.paused, completed: w.completed }) === b),
    vacancies: (b: string) => vacancies.filter((v) => vacancyBucket(v.status) === b),
    masters: (b: string) => masters.filter((m) => masterBucket(m.status) === b),
  };
  const count = (b: string) => inBucket.workers(b).length + inBucket.vacancies(b).length + inBucket.masters(b).length;
  const shown = { workers: inBucket.workers(bucket), vacancies: inBucket.vacancies(bucket), masters: inBucket.masters(bucket) };
  const none = !workers.length && !vacancies.length && !masters.length;
  const shownEmpty = !shown.workers.length && !shown.vacancies.length && !shown.masters.length;
  // boshqa roldagi e'lonlar ko'rsatilmaydi — faqat soni va bir bosishda o'sha rolga o'tish (e'lon "yo'qolib qoldi" deb o'ylamasin)
  const otherCount = employer ? mine.workers.length + allMasters.length : worker ? mine.vacancies.length : 0;
  // yagona "E'lon berish": vakansiya — yordamchi bilan alohida ekran; birinchi ishchi e'loni — chatning o'zida (3-bosqich),
  // keyingilari — yangi e'lon shakli (0086)
  const hasWorkerListing = workers.some((w) => w.completed);
  const postHref = employer ? "/post/vacancy?ai=1" : hasWorkerListing ? "/post/worker?new=1" : "/chat?post=new";

  return (
    <Shell>
      <div className="container-narrow space-y-4 py-6 text-lg sm:py-8" data-my-listings-page data-bucket={bucket}>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-page font-extrabold tracking-tight sm:text-page-lg">{t("easy.home2.my_listings")}</h1>
          <Link
            href={postHref}
            prefetch={false}
            data-track="post_start"
            data-track-to="my_listings"
            data-my-listings-post
            {...(!employer && hasWorkerListing ? { "data-add-worker-listing": "" } : {})}
            className="press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 text-base font-bold text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-5" strokeWidth={2.6} aria-hidden />
            {employer ? t("easy.matches.employer_cta") : t("easy.home2.post_cta")}
          </Link>
        </div>

        {/* yorliqlar: Faol · To'xtatilgan · Yakunlangan · Qoralama */}
        {/* yangi dizayn (2026-12-24, 2-bosqich): ostiga chizilgan yorliqlar — rangli plita o'rniga */}
        <nav aria-label={t("easy.cabinet.buckets_label")} className="-mx-1 grid grid-cols-4 border-b border-border sm:mx-0" data-listing-buckets>
          {LISTING_BUCKETS.map((b) => {
            const active = b === bucket;
            const n = count(b);
            return (
              <Link
                key={b}
                href={bucketHref(b)}
                scroll={false}
                aria-current={active ? "page" : undefined}
                data-bucket-tab={b}
                className={cn(
                  // to'rt yorliq bir qatorda: nom ustida, soni ostida; harf o'lchami ekran eniga qarab (320 px da 11 px) — nom kesilmaydi
                  "press -mb-px flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 border-b-2 px-0.5 py-1.5 text-[clamp(11px,3.4vw,13px)] font-semibold leading-tight",
                  active ? "border-primary text-primary-ink" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="max-w-full truncate">{t(`easy.cabinet.bucket_${b}`)}</span>
                <span className={cn("rounded-md px-1.5 text-xs font-bold", active ? "bg-primary-soft text-primary-ink" : "bg-secondary")}>{n}</span>
              </Link>
            );
          })}
        </nav>

        {askStillLooking ? <StillLookingCard count={listedWorkers} /> : null}

        {none ? (
          <p className="rounded-2xl border border-dashed border-border p-4 text-base text-muted-foreground" data-my-listings-empty>
            {t("easy.cabinet.no_listings")}
          </p>
        ) : shownEmpty ? (
          <p className="rounded-2xl border border-dashed border-border p-4 text-base text-muted-foreground" data-bucket-empty>
            {t(`easy.cabinet.empty_${bucket}`)}
          </p>
        ) : (
          <MyListingsSection bucket={bucket} workers={shown.workers} vacancies={shown.vacancies} paid={mine.paid} workerPaid={mine.workerPaid} masters={shown.masters} />
        )}

        {/* "Sizga mos" bo'limi yo'q (ega, 2026-11-22: "moslik umuman kerak emas"). Arizalar yo'q — bog'lanish faqat telefon orqali */}
        {otherCount ? (
          <RoleSwitchRow
            tone="neutral"
            to="/cabinet/elonlar"
            target={employer ? "worker" : "employer"}
            title={t(employer ? "easy.side.switch.to_worker" : "easy.side.switch.to_employer")}
            hint={t(employer ? "easy.cabinet.other_role_worker" : "easy.cabinet.other_role_employer", { count: otherCount })}
          />
        ) : null}
      </div>
    </Shell>
  );
}
