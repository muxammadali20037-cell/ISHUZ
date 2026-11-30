import { Suspense } from "react";
import Link from "next/link";
import { BellRing, Building2, ClipboardCheck, ClipboardList, MapPin, MessageSquareText, PhoneCall, type LucideIcon } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { BrandLogo } from "@/components/shared/brand-logo";
import { SalaryText } from "@/components/shared/salary-text";
import { getEntryStats } from "@/features/landing/entry-queries";
import { searchVacancyCardsWithTotal } from "@/features/jobs/queries";
import type { AppMode } from "@/features/mode/mode";

const num = (n: number) => new Intl.NumberFormat("ru-RU").format(n);

/**
 * Kirish oqimining kompyuterdagi chap paneli (ega, 2026-11-30: "kirish oynasi kompyuterda juda prostoy"). Faqat lg+ da ko'rinadi
 * (EntryScreen `aside`), telefonda o'zgarish yo'q. To'q navy sirt (bosh sahifa sarlavhasi bilan bir xil `.hero-navy`):
 * logo, rolga mos sarlavha va kirgandan keyin nima qila olishi (faqat bor imkoniyatlar), pastda — bazadagi eng yangi 3 ta
 * vakansiya va faol vakansiyalar soni (soxta raqam yo'q; 0 yoki xato bo'lsa — ko'rsatilmaydi).
 */
export async function EntryAside({ mode }: { mode: AppMode | null }) {
  const { t } = await getT();
  const employer = mode === "employer";
  const title = mode === "worker" ? t("auth.panel.title_worker") : employer ? t("auth.panel.title_employer") : t("auth.panel.title");
  const benefits: { icon: LucideIcon; text: string }[] = employer
    ? [
        { icon: ClipboardList, text: t("auth.panel.employer_1") },
        { icon: ClipboardCheck, text: t("auth.panel.employer_2") },
        { icon: MessageSquareText, text: t("auth.panel.employer_3") },
      ]
    : [
        { icon: PhoneCall, text: t("auth.panel.worker_1") },
        { icon: ClipboardCheck, text: t("auth.panel.worker_2") },
        { icon: BellRing, text: t("auth.panel.worker_3") },
      ];
  return (
    <div className="flex h-full w-full flex-col px-12 py-10 xl:px-16">
      <Link href="/" aria-label={t("common.nav.home")} className="inline-flex min-h-11 w-fit items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <BrandLogo onDark />
      </Link>
      <div className="mt-10 max-w-lg xl:mt-16">
        <p className="text-4xl font-semibold leading-tight tracking-tight text-balance xl:text-5xl">{title}</p>
        <p className="mt-4 text-lg leading-relaxed text-navy-muted">{t("auth.panel.subtitle")}</p>
        <ul aria-label={t("auth.panel.benefits")} className="mt-8 grid gap-4">
          {benefits.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-3.5">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-navy-line text-hero-accent" aria-hidden>
                <Icon className="size-4.5" />
              </span>
              <span className="text-base leading-relaxed">{text}</span>
            </li>
          ))}
        </ul>
      </div>
      {/* past ekranlarda (noutbuk 768 px) ro'yxat sig'maydi — ko'rsatilmaydi, panel aylantirilmaydi */}
      <div className="mt-auto pt-8 [@media(max-height:759px)]:hidden">
        <Suspense fallback={null}>
          <LatestVacancies />
        </Suspense>
      </div>
    </div>
  );
}

/** Eng yangi 3 ta vakansiya (haqiqiy, bosilsa — vakansiya sahifasi) va faol vakansiyalar soni */
async function LatestVacancies() {
  const [{ t, locale }, stats, res] = await Promise.all([getT(), getEntryStats(), searchVacancyCardsWithTotal({ p_sort: "newest", p_limit: 3 })]);
  const items = res?.items ?? [];
  if (!items.length) return null;
  const count = stats && stats.vacancies > 0 ? stats.vacancies : 0;
  return (
    <section aria-labelledby="entry-latest" className="max-w-lg">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="entry-latest" className="text-sm font-semibold text-navy-muted">
          {t("auth.panel.latest")}
        </h2>
        {count ? (
          <span className="inline-flex items-center gap-2 text-sm text-navy-muted">
            <span className="entry-live" aria-hidden />
            {t("welcome.hero.live", { count: num(count) })}
          </span>
        ) : null}
      </div>
      <ul className="divide-y divide-border overflow-hidden rounded-2xl bg-card text-foreground shadow-md">
        {items.map((v) => {
          const region = locale === "ru" ? v.region_name_ru : v.region_name_uz;
          const place = v.is_remote ? t("enums.employment_type.remote") : region;
          return (
            <li key={v.id} className="relative flex items-center gap-3 px-4 py-2.5 hover:bg-background">
              <div className="min-w-0 flex-1">
                <Link href={`/jobs/${v.slug}`} prefetch={false} className="line-clamp-1 font-semibold leading-snug after:absolute after:inset-0">
                  {v.title}
                </Link>
                <p className="mt-0.5 flex min-w-0 items-center gap-3 text-sm text-muted-foreground">
                  {v.company_name ? (
                    <span className="inline-flex min-w-0 items-center gap-1">
                      <Building2 className="size-3.5 shrink-0" aria-hidden />
                      <span className="truncate">{v.company_name}</span>
                    </span>
                  ) : null}
                  {place ? (
                    <span className="inline-flex shrink-0 items-center gap-1">
                      <MapPin className="size-3.5" aria-hidden />
                      {place}
                    </span>
                  ) : null}
                </p>
              </div>
              <SalaryText
                from={v.salary_from}
                to={v.salary_to}
                type={v.salary_type}
                negotiable={v.salary_negotiable}
                className="shrink-0 text-sm font-semibold text-primary-ink"
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

