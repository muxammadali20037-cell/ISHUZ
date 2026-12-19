"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { BadgeCheck, BriefcaseBusiness, CheckCircle2, ChevronRight, CircleMinus, Clock, MapPin, Phone, Wallet, XCircle } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { formatDayMonth, formatMoney, formatPhone, postedDay, telHref } from "@/lib/format/core";
import { ProfessionImage } from "@/components/shared/profession-image";
import { Photo } from "@/components/shared/photo";
import { SalaryText } from "@/components/shared/salary-text";
import { listingPreviewAttr, vacancyPreviewAttr } from "@/components/shared/nav-preview-data";
import { levelToExperience } from "@/features/post/types";
import type { Enums } from "@/types/database.types";
import { cn } from "@/lib/utils";
import { isCityRegion } from "@/lib/geo/city";
import { SaveButton } from "@/features/saved/components/save-button";
import { CategoryIcon } from "@/components/shared/category-icon";
import { STATUS_TONE } from "@/features/applications/types";
import { TONE_BADGE } from "@/features/applications/components/tone";

interface PlaceNames {
  region_name_uz: string | null;
  region_name_ru: string | null;
  region_name_en: string | null;
  region_name_oz: string | null;
  district_name_uz: string | null;
  district_name_ru: string | null;
  district_name_en: string | null;
  district_name_oz: string | null;
}

export interface JobCardData extends PlaceNames {
  id: string;
  slug: string;
  title: string;
  employer_name: string | null;
  employer_verified: boolean;
  profession_node_id: string | null;
  profession_name_uz: string | null;
  profession_name_ru: string | null;
  profession_name_en: string | null;
  category_slug: string | null;
  category_icon: string | null;
  region_wide: boolean;
  is_remote: boolean;
  salary_from: number | null;
  salary_to: number | null;
  salary_type: Enums<"salary_type">;
  salary_negotiable: boolean;
  schedule: Enums<"work_schedule">;
  experience_min_months: number;
  summary: string | null;
  phone: string | null;
  is_featured: boolean;
  /** joylangan vaqt (kartada "Bugun" / "Kecha" / sana) */
  published_at?: string | null;
}

export interface WorkerCardData extends PlaceNames {
  id: string;
  first_name: string;
  last_initial: string | null;
  avatar_url: string | null;
  headline: string | null;
  profession_node_id: string | null;
  profession_name_uz: string | null;
  profession_name_ru: string | null;
  profession_name_en: string | null;
  category_slug: string | null;
  category_icon: string | null;
  about: string | null;
  region_wide: boolean;
  remote_ok: boolean;
  experience_level: Enums<"experience_level">;
  salary_expected: number | null;
  phone: string | null;
  /** holat ("Hozir ish qidirmoqda" — faqat `active`); ro'yxat manbai bermasa — ko'rsatilmaydi */
  status?: Enums<"worker_status"> | null;
}

/** Kartani bosganda vakansiya sahifasi darhol shu ma'lumot bilan ochiladi (nav-preview.tsx) */
function jobPreview(job: JobCardData, place: string | null) {
  return vacancyPreviewAttr({
    title: job.title,
    company: job.employer_name,
    place,
    salaryFrom: job.salary_from,
    salaryTo: job.salary_to,
    salaryType: job.salary_type,
    negotiable: job.salary_negotiable,
  });
}

/**
 * Ishchi kartasini bosganda e'lon sahifasi (/listing/[id]) darhol shu ma'lumot bilan ochiladi (nav-preview.tsx). `seeking` —
 * faqat holati ma'lum va faol bo'lsa (kartadagidek). Viloyat — sahifadagi odam qatoridagidek.
 */
export function useListingPreview() {
  const { name } = useT();
  return (worker: WorkerCardData, profession: string) =>
    listingPreviewAttr({
      title: profession || worker.headline || worker.first_name,
      name: `${worker.first_name}${worker.last_initial ? ` ${worker.last_initial}.` : ""}`,
      region: worker.region_name_uz
        ? name({ name_uz: worker.region_name_uz, name_ru: worker.region_name_ru ?? worker.region_name_uz, name_en: worker.region_name_en, name_oz: worker.region_name_oz })
        : null,
      salary: worker.salary_expected,
      seeking: worker.status === "active",
    });
}

export function usePlace() {
  const { t, name } = useT();
  return (r: PlaceNames, remote: boolean) => {
    if (remote && !r.region_name_uz) return t("easy.search.remote");
    const region = r.region_name_uz ? name({ name_uz: r.region_name_uz, name_ru: r.region_name_ru ?? r.region_name_uz, name_en: r.region_name_en, name_oz: r.region_name_oz }) : null;
    const district = r.district_name_uz ? name({ name_uz: r.district_name_uz, name_ru: r.district_name_ru ?? r.district_name_uz, name_en: r.district_name_en, name_oz: r.district_name_oz }) : null;
    if (!region) return remote ? t("easy.search.remote") : "—";
    // tuman ko'rsatilmagan e'lon — "Butun viloyat" (shaharda — "Butun shahar") deb ochiq yoziladi (aniq tuman natijasi sifatida yashirilmaydi)
    return `${region} · ${district ?? t(isCityRegion({ name_uz: r.region_name_uz }) ? "easy.card.city_wide" : "easy.card.region_wide")}`;
  };
}

/**
 * Kartadagi qisqa joy (bitta qatorga sig'sin): eng aniq qismi — tuman — birinchi, joy yetmasa viloyat nomi qisqaradi;
 * Toshkent shahrida faqat tuman. To'liq joy (usePlace) — title va ekran o'qigichi uchun.
 */
export function useShortPlace() {
  const { t, name } = useT();
  return (r: PlaceNames, remote: boolean) => {
    if (remote && !r.region_name_uz) return t("easy.search.remote");
    const region = r.region_name_uz ? name({ name_uz: r.region_name_uz, name_ru: r.region_name_ru ?? r.region_name_uz, name_en: r.region_name_en, name_oz: r.region_name_oz }) : null;
    const district = r.district_name_uz ? name({ name_uz: r.district_name_uz, name_ru: r.district_name_ru ?? r.district_name_uz, name_en: r.district_name_en, name_oz: r.district_name_oz }) : null;
    if (!region) return remote ? t("easy.search.remote") : "—";
    if (!district) return region;
    return isCityRegion({ name_uz: r.region_name_uz }) ? district : `${district} · ${region}`;
  };
}

/** Katta "Qo'ng'iroq qilish" (tel:, brend rangi) + raqam — ishchi e'loni sahifasidagi bog'lanish bo'limi uchun */
export function CallBlock({ phone, className }: { phone: string; className?: string }) {
  const { t } = useT();
  return (
    <div className={cn("space-y-2", className)}>
      <a
        href={telHref(phone)}
        className="press flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-lg font-bold text-primary-foreground shadow-sm hover:bg-primary-hover"
      >
        <Phone className="size-6" aria-hidden /> {t("easy.card.call")}
      </a>
      {/* raqamning o'zi ham bosilsa — qo'ng'iroq (ega, 2026-11-19) */}
      <p className="text-center">{<a href={telHref(phone)} data-tel className="text-lg font-semibold tabular underline-offset-4 hover:underline">{formatPhone(phone)}</a>}</p>
    </div>
  );
}

/** "Bugun" / "Kecha" / "12-oktabr" — Toshkent vaqti bo'yicha (kartadagi e'lon sanasi) */
export function usePosted() {
  const { t, locale } = useT();
  return (iso: string | null | undefined) => {
    if (!iso) return null;
    const rel = postedDay(iso);
    return rel === "today" ? t("common.labels.today") : rel === "yesterday" ? t("common.labels.yesterday") : formatDayMonth(iso, locale);
  };
}

// Karta (2026-10 redizayn, COBALT SUN): matn birinchi — lavozim → maosh va davri → kompaniya → hudud · grafik · tajriba →
// sana va amal. Butun karta bosiladi (sarlavha havolasi kartani qoplaydi, `after:inset-0`); "Saqlash" — o'ng yuqori burchakda,
// amal tugmasi — pastki qatorda (ikkalasi `relative z-10`, karta havolasi ustida). Katta rasm va rangli belgilar yo'q.
// 3.0: oq karta, yumshoq ko'kish soya (namunadagi e'lon kartalari)
// 5.0 (ega "ko'k-oq" dizayni): oq panel, radius 1rem, ichki 20 px, nozik soya; sichqoncha borganda — 4 px ko'tariladi, ko'k nur
// soyasi va tepada ko'k gradient chiziq ochiladi
const cardCls = "group relative overflow-hidden rounded-2xl border border-border/70 bg-card px-4 py-3 shadow-card sm:p-5 transition-[translate,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-glow focus-within:border-primary/60";
const stretched = "after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring";
const thumbCls = "size-12 shrink-0 rounded-lg";
// amallar (ega namunasi, 2026-12-19): ikkita katta tugma — yashil «Qo'ng'iroq» va «Batafsil» (bosish maydoni 48 px)
const btnBase = "press relative z-10 inline-flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-base font-bold";
const callCls = cn(btnBase, "bg-success text-success-foreground shadow-sm hover:bg-success/90");
const moreCls = cn(btnBase, "border border-primary/40 bg-card text-primary-ink hover:bg-primary-soft");
const metaCls = "flex shrink-0 items-center gap-1";
/** sichqoncha borganda tepadan ochiladigan 1 px ko'k gradient chiziq */
function HoverLine() {
  return <span className="brand-fill pointer-events-none absolute inset-x-0 top-0 h-px origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100" aria-hidden />;
}
const chipCls = "min-w-0 truncate rounded-md bg-secondary px-2 py-1 text-sm font-medium text-foreground/80";
// o'z arizasi holati (ariza tugmasi o'rnida): bosilsa — "Arizalarim"
// Rang holatga qarab, arizalar sahifasidagi bilan bir xil (`STATUS_TONE`): rad etilgan — qizil, qaytarib olingan — kulrang,
// faqat taklif/ishga olindi — yashil. Avval hamma holat yashil "✓" bilan chiqardi (audit: rad etilgan ham yashil edi).
const appliedCls = "press relative z-10 inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-lg px-3 text-sm font-bold hover:opacity-85";
function AppliedIcon({ status }: { status: Enums<"application_status"> }) {
  const tone = STATUS_TONE[status];
  const Icon = tone === "success" ? CheckCircle2 : tone === "destructive" ? XCircle : tone === "muted" ? CircleMinus : Clock;
  return <Icon className="size-4 shrink-0" aria-hidden />;
}
const saveCls = "absolute right-1.5 top-1.5 z-10";

/**
 * Qalin "jonli" holat (ega, 2026-11-18: "vakansiya tagiga — jirniy, ko'zga tashlanib tursin"; 2026-12-19: «qizilmas yashil
 * bo'lsin» — ikkalasi ham yashil):
 * vakansiyada "Hozir ishchi qidirmoqda", ishchi e'lonida "Hozir ish qidirmoqda". Faqat haqiqiy holatda ko'rsatiladi
 * (faol vakansiya; ishchi holati `active`). Nuqta sekin "nafas oladi" (harakat kamaytirilgan rejimda — qimirlamaydi).
 */
export function LiveStatus({ kind, wrap, className }: { kind: "hiring" | "seeking"; wrap?: boolean; className?: string }) {
  const { t } = useT();
  // "Hozir ish qidirmoqda" — yashil (ega, 2026-11-24); "Hozir ishchi qidirmoqda" ham yashil (ega, 2026-12-19: «qizilmas yashil»)
  return (
    <span data-live-status={kind} className={cn("flex gap-2 text-sm font-extrabold leading-tight text-success", wrap ? "items-start" : "items-center", className)}>
      <span className={cn("relative flex size-2.5 shrink-0", wrap && "mt-[0.2em]")} aria-hidden>
        {/* to'lqin 3 marta (≈3 s) — e'tiborni tortadi, keyin nuqta tinch turadi: ro'yxatdagi 20 ta kartada cheksiz animatsiya
            telefonni doim band qilib turardi (2026-12-03 o'lchov: sahifa ochilgandagi uslub hisobi ~40% kamaydi) */}
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-50 [animation-iteration-count:3] motion-reduce:hidden" />
        <span className="relative inline-flex size-2.5 rounded-full bg-success" />
      </span>
      {/* wrap: tor joyda kesilmasin — kerak bo'lsa bir necha qatorga (ega skrinshoti, 2026-11-22: "Hozir ishchi…" kesilardi) */}
      <span className={cn("min-w-0", wrap ? "break-words" : "truncate")}>{t(kind === "hiring" ? "easy.card.hiring_now" : "easy.card.seeking_now")}</span>
    </span>
  );
}

/**
 * Kartaning pastki tugmalari (ega namunasi, 2026-12-19): chapda yashil — raqam bo'lsa «Qo'ng'iroq» (bitta bosishda), bo'lmasa
 * «Bog'lanish» (e'lon sahifasining aloqa bo'limi: katta «Qo'ng'iroq qilish» / «Raqamni ko'rsatish»); o'ngda «Batafsil».
 * Ro'yxatda raqam odatda yo'q (0074: ommaviy yig'ishga qarshi). `children` — «Batafsil» o'rnida (masalan, o'z arizasi holati).
 */
export function CardButtons({ phone, contactHref, href, children, className }: { phone: string | null; contactHref: string; href: string; children?: ReactNode; className?: string }) {
  const { t } = useT();
  return (
    <div className={cn("mt-3 flex gap-2", className)} data-card-actions>
      {phone ? (
        <a href={telHref(phone)} className={callCls} aria-label={`${t("easy.card.call")}: ${formatPhone(phone)}`} title={formatPhone(phone)} data-card-call>
          <Phone className="size-5 shrink-0" aria-hidden /> <span className="truncate">{t("easy.card.call_short")}</span>
        </a>
      ) : (
        <Link href={contactHref} prefetch={false} className={callCls} data-card-contact>
          <Phone className="size-5 shrink-0" aria-hidden /> <span className="truncate">{t("easy.card.contact")}</span>
        </Link>
      )}
      {children ?? (
        // e'lon sahifasi sarlavha orqali oldindan yuklanadi — ikkinchi prefetch ro'yxatda asosiy oqimni band qilmasin
        <Link href={href} prefetch={false} className={moreCls} data-card-details>
          <span className="truncate">{t("easy.card.details")}</span>
          <ChevronRight className="size-5 shrink-0" aria-hidden />
        </Link>
      )}
    </div>
  );
}

/** Kompaniya belgisi: haqiqiy logotip bo'lmasa — bosh harf (neytral), soxta logotip yo'q */
export function OrgMark({ name }: { name: string }) {
  return (
    <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-secondary text-2xs font-bold uppercase text-foreground/70 sm:size-6 sm:text-xs" aria-hidden>
      {name.trim().slice(0, 1)}
    </span>
  );
}

/**
 * Bosh sahifa hero'sidagi "Yangi vakansiyalar" qatori (2026-11 redizayn): haqiqiy e'lon — bosilsa sahifasi ochiladi (bezak emas).
 * Bosh harf belgisi · lavozim · ish beruvchi va hudud · maosh.
 */
export function JobPeekRow({ job }: { job: JobCardData }) {
  const { t } = useT();
  const shortPlace = useShortPlace();
  const posted = usePosted();
  const org = job.employer_name ?? job.title;
  return (
    <Link href={`/jobs/${job.slug}`} prefetch={false} {...jobPreview(job, shortPlace(job, job.is_remote))} className="relative flex gap-3 rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/40">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary-soft text-lg font-extrabold uppercase text-primary-ink" aria-hidden>
        {org.trim().slice(0, 1)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="min-w-0 truncate text-sm font-bold leading-snug">{job.title}</h3>
          <span className="shrink-0 text-2xs text-muted-foreground">{posted(job.published_at)}</span>
        </div>
        <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
          {job.employer_name ? <span className="truncate">{job.employer_name}</span> : null}
          {job.employer_verified ? <BadgeCheck className="size-3.5 shrink-0 text-primary-ink" role="img" aria-label={t("jobs.detail.company_verified")} /> : null}
          {job.employer_name ? <span aria-hidden>·</span> : null}
          <span className="truncate">{shortPlace(job, job.is_remote)}</span>
        </p>
        <SalaryText
          from={job.salary_from}
          to={job.salary_to}
          type={job.salary_type}
          negotiable={job.salary_negotiable}
          className={cn("mt-1 block truncate text-sm font-bold", job.salary_negotiable || (!job.salary_from && !job.salary_to) ? "text-muted-foreground" : "text-primary-ink")}
        />
      </div>
    </Link>
  );
}

const EXP_STEPS = [60, 36, 24, 12, 6] as const;

/**
 * Vakansiya kartasi: lavozim (2 qatorgacha) → maosh va to'lov davri → kompaniya (faqat haqiqatan tasdiqlangan bo'lsa — belgi) →
 * hudud · grafik · tajriba → sana (TOP bo'lsa — sariq belgi) va amal. `saved` berilsa — "Saqlash" (holati bilan); berilmasa — yo'q
 * (holati noma'lum joylarda adashtirmasin). `applied` — o'z arizasi holati: "Ariza yuborish" o'rniga holat. `imageUrl`/`photoPath` —
 * ro'yxatda ko'rsatilmaydi (matn muhim); e'lon sahifasida ko'rinadi.
 */
export function JobResultCard({
  job,
  saved,
  savedRefresh,
  applied,
}: {
  job: JobCardData;
  imageUrl?: string | null;
  photoPath?: string | null;
  saved?: boolean;
  savedRefresh?: boolean;
  applied?: Enums<"application_status"> | null;
}) {
  const { t, tEnum } = useT();
  const place = usePlace();
  const shortPlace = useShortPlace();
  const posted = usePosted();
  const when = posted(job.published_at);
  const step = EXP_STEPS.find((m) => job.experience_min_months >= m);
  const expValue = tEnum("experience_min_months", String(step ?? 6));
  const experience = job.experience_min_months === 0 ? t("easy.card.no_experience") : t("easy.card.experience", { value: expValue });
  const schedule = job.schedule !== "negotiable" ? tEnum("work_schedule", job.schedule) : null;
  const where = place(job, job.is_remote);
  const today = !!job.published_at && postedDay(job.published_at) === "today";
  return (
    <article className={cardCls}>
      <HoverLine />
      <h3 className={cn("line-clamp-2 break-words text-lg font-bold leading-snug", saved !== undefined && "pr-10")}>
        <Link href={`/jobs/${job.slug}`} prefetch={false} {...jobPreview(job, where)} className={stretched}>
          {job.title}
        </Link>
      </h3>
      <SalaryText
        from={job.salary_from}
        to={job.salary_to}
        type={job.salary_type}
        negotiable={job.salary_negotiable}
        // maosh — yashil, qalin (ega namunasi, 2026-12-19); kelishiladi — oddiy kulrang matn
        className={cn(
          "mt-1 block sm:mt-1.5",
          job.salary_negotiable || (!job.salary_from && !job.salary_to) ? "text-sm font-semibold text-muted-foreground" : "text-base font-extrabold text-success",
        )}
      />
      {job.employer_name ? (
        <p className="mt-1.5 flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground/90 sm:mt-3">
          <OrgMark name={job.employer_name} />
          <span className="truncate">{job.employer_name}</span>
          {/* faqat moderator tasdiqlagan kompaniya (companies.verification_status = verified) */}
          {job.employer_verified ? <BadgeCheck className="size-4 shrink-0 text-primary-ink" role="img" aria-label={t("jobs.detail.company_verified")} /> : null}
        </p>
      ) : null}
      {/* bitta qator: hudud (qisqa: tuman birinchi; to'liq — title va ekran o'qigichida) · grafik · tajriba */}
      {/* tor joyda (masalan, ish beruvchining "ish izlovchilar qanday ko'radi" bo'limida) hudud "T…" bo'lib qolmasin —
          sig'masa keyingi qatorga o'tadi (ega skrinshoti, 2026-11-22) */}
      <ul className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground sm:mt-2">
        <li className="flex min-w-0 items-center gap-1" title={where}>
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate" aria-hidden>
            {shortPlace(job, job.is_remote)}
          </span>
          <span className="sr-only">{where}</span>
        </li>
        {schedule ? (
          <li className={metaCls}>
            <Clock className="size-3.5 shrink-0" aria-hidden />
            <span className="whitespace-nowrap">{schedule}</span>
          </li>
        ) : null}
        <li className={metaCls} title={experience}>
          <BriefcaseBusiness className="size-3.5 shrink-0" aria-hidden />
          {job.experience_min_months === 0 ? (
            <span className="whitespace-nowrap">{experience}</span>
          ) : (
            <>
              <span className="sr-only">{experience}</span>
              <span className="whitespace-nowrap" aria-hidden>
                {expValue}
              </span>
            </>
          )}
        </li>
        {when ? (
          // e'lon sanasi — qatorning o'ng chetida (bugungi — yashil); hudud kerak bo'lsa qisqaradi
          <li className={cn("ml-auto shrink-0 whitespace-nowrap font-medium", today && "text-success")} data-posted suppressHydrationWarning>
            {when}
          </li>
        ) : null}
      </ul>
      <div className="mt-2 flex items-center gap-2">
        {job.is_featured ? <span className="shrink-0 rounded bg-highlight px-1.5 py-0.5 text-xs font-bold text-highlight-foreground">{t("easy.card.featured")}</span> : null}
        {/* yashil "Hozir ishchi qidirmoqda" (ega, 2026-12-19) — tor ekranda kesilmaydi, ikki qatorga o'tadi. Kartalarda faqat faol
            vakansiyalar. */}
        <LiveStatus kind="hiring" wrap className="min-w-0 flex-1 text-sub" />
      </div>
      <CardButtons phone={job.phone} contactHref={`/jobs/${job.slug}#aloqa`} href={`/jobs/${job.slug}`}>
        {applied ? (
          <Link href="/applications" prefetch={false} className={cn(appliedCls, "flex-1 justify-center", TONE_BADGE[STATUS_TONE[applied]])} data-status={applied}>
            <AppliedIcon status={applied} />
            <span className="truncate">{t("easy.card.applied_status", { status: tEnum("application_status", applied) })}</span>
          </Link>
        ) : undefined}
      </CardButtons>
      {saved !== undefined ? <SaveButton kind="vacancy" id={job.id} initial={saved} label={job.title} refresh={savedRefresh} variant="ghost" className={saveCls} /> : null}
    </article>
  );
}

export function WorkerResultCard({ worker, imageUrl, saved, savedRefresh }: { worker: WorkerCardData; imageUrl?: string | null; saved?: boolean; savedRefresh?: boolean }) {
  const { t, tEnum, name, locale } = useT();
  const place = usePlace();
  const listingPreview = useListingPreview();
  const profession = worker.profession_name_uz
    ? name({ name_uz: worker.profession_name_uz, name_ru: worker.profession_name_ru ?? worker.profession_name_uz, name_en: worker.profession_name_en })
    : (worker.headline ?? "");
  const exp = levelToExperience(worker.experience_level);
  const expText = t("easy.card.experience", { value: exp ? t(`easy.worker.exp.${exp}`) : "—" });
  const salaryAmount = worker.salary_expected ? formatMoney(worker.salary_expected, locale) : "";
  const salarySuffix = tEnum("salary_type_suffix", "monthly");
  const fullName = `${worker.first_name}${worker.last_initial ? ` ${worker.last_initial}.` : ""}`;
  return (
    <article className={cardCls}>
      <div className="flex gap-3">
        {/* haqiqiy surat (egasi yuklagan); ochilmasa — kasb tasviri */}
        <Photo
          src={worker.avatar_url}
          alt={fullName}
          sizes="56px"
          className={thumbCls}
          fallback={<ProfessionImage url={imageUrl} icon={worker.category_icon} name={profession} className={thumbCls} iconClassName="size-6" />}
        />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg font-bold leading-snug">
            <Link href={`/listing/${worker.id}`} prefetch={false} {...listingPreview(worker, profession)} className={stretched}>
              {fullName}
            </Link>
          </h3>
          {worker.status === "active" ? <LiveStatus kind="seeking" className="my-0.5" /> : null}
          <p className="truncate text-base font-semibold text-primary-ink">{profession}</p>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {place(worker, false)}
            {worker.remote_ok ? ` · ${t("easy.card.remote")}` : ""}
          </p>
          {salaryAmount ? (
            // ikonka + summa: "Желаемая зарплата: …" kabi uzun yozuv summani kesib qo'ymasin; to'liq matn — ekran o'qigichi uchun
            <p className="flex min-w-0 items-center gap-1 text-sm font-semibold" title={`${t("easy.card.salary_expected", { amount: salaryAmount })}${salarySuffix}`}>
              <Wallet className="size-4 shrink-0 text-primary-ink" aria-hidden />
              <span className="sr-only">
                {t("easy.card.salary_expected", { amount: salaryAmount })}
                {salarySuffix}
              </span>
              <span className="truncate tabular" aria-hidden>
                {salaryAmount}
                <span className="font-normal text-muted-foreground">{salarySuffix}</span>
              </span>
            </p>
          ) : null}
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2">
        {saved !== undefined ? <SaveButton kind="worker" id={worker.id} initial={saved} label={fullName} refresh={savedRefresh} className="relative z-10" /> : null}
        {/* qisqa: ikonka + "3+ yil" (pastki qator bitta qatorga sig'sin, ru/en da ham); to'liq "Tajriba: …" — ekran o'qigichi uchun */}
        <span className={cn(chipCls, "flex items-center gap-1")} title={expText}>
          <BriefcaseBusiness className="size-4 shrink-0 text-primary-ink" aria-hidden />
          <span className="sr-only">{expText}</span>
          <span className="truncate" aria-hidden>
            {exp ? t(`easy.card.exp_short.${exp}`) : "—"}
          </span>
        </span>
      </div>
      <CardButtons phone={worker.phone} contactHref={`/listing/${worker.id}#contact`} href={`/listing/${worker.id}`} />
    </article>
  );
}

const compactRow = "press flex min-h-16 items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 hover:border-primary/40";

/** Ixcham qator (qidiruv boshidagi "Yangi e'lonlar"): nomi, maosh, joy — bosilsa e'lon sahifasi */
export function JobCompactRow({ job }: { job: JobCardData }) {
  const place = usePlace();
  return (
    <Link href={`/jobs/${job.slug}`} prefetch={false} {...jobPreview(job, place(job, job.is_remote))} className={compactRow}>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-ink" aria-hidden>
        <CategoryIcon name={job.category_icon} className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg font-bold leading-snug">{job.title}</span>
        <SalaryText from={job.salary_from} to={job.salary_to} type={job.salary_type} negotiable={job.salary_negotiable} className="block truncate text-base" />
        <span className="block truncate text-sm text-muted-foreground">{place(job, job.is_remote)}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

export function WorkerCompactRow({ worker }: { worker: WorkerCardData }) {
  const { t, name } = useT();
  const place = usePlace();
  const profession = worker.profession_name_uz
    ? name({ name_uz: worker.profession_name_uz, name_ru: worker.profession_name_ru ?? worker.profession_name_uz, name_en: worker.profession_name_en })
    : (worker.headline ?? "");
  const exp = levelToExperience(worker.experience_level);
  const listingPreview = useListingPreview();
  return (
    <Link href={`/listing/${worker.id}`} prefetch={false} {...listingPreview(worker, profession)} className={compactRow}>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-ink" aria-hidden>
        <CategoryIcon name={worker.category_icon} className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg font-bold leading-snug">
          {worker.first_name}
          {worker.last_initial ? ` ${worker.last_initial}.` : ""} · <span className="text-primary-ink">{profession}</span>
        </span>
        <span className="block truncate text-base">{t("easy.card.experience", { value: exp ? t(`easy.worker.exp.${exp}`) : "—" })}</span>
        <span className="block truncate text-sm text-muted-foreground">{place(worker, false)}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}
