import Link from "next/link";
import { ChevronDown, Inbox, ListOrdered, MousePointerClick, PenLine, Send, Users, type LucideIcon } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { BrandLogo } from "@/components/shared/brand-logo";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import type { HireSectorKey } from "../sectors";
import { HireComposer, HireJumpButton, HireStickyCta } from "./hire-composer";

/**
 * /xodim-kerak — Instagram/Telegram reklamasidan kelgan ish beruvchi uchun bitta maqsadli sahifa (ega, 2026-12-10:
 * "ish beruvchilarga maksimal qulay oyna bo'lsin, chiqib ketmasligi kerak"). Shuning uchun:
 *  - yuqori panel, menyu va boshqa bo'limlarga havolalar yo'q (logotip ham havola emas) — faqat til tanlash;
 *  - birinchi ekranda darhol yozuv bloki: soha → lavozim → bir gap → "Davom etish" (yordamchi shu gap bilan boshlaydi);
 *  - pastda faqat ishonch uchun qisqa ma'lumot (3 qadam, nima beradi, savollar) va yana o'sha tugma;
 *  - matnlar faqat haqiqatda bor narsa: narx bazadagi listings_paid() dan, kanal, moslik bo'yicha saralash, tayyor nomzodlar.
 * Adashib kelgan ish izlovchi uchun eng pastda bitta havola (/post/worker).
 */
export async function HireLanding({ price, sector = null }: { price: "free" | "paid" | null; sector?: HireSectorKey | null }) {
  const { t } = await getT();
  const steps: { icon: LucideIcon; title: string; text: string }[] = [
    { icon: PenLine, title: t("welcome.hire.step1_title"), text: t("welcome.hire.step1_text") },
    { icon: MousePointerClick, title: t("welcome.hire.step2_title"), text: t("welcome.hire.step2_text") },
    { icon: Inbox, title: t("welcome.hire.step3_title"), text: t("welcome.hire.step3_text") },
  ];
  const gets: { icon: LucideIcon; title: string; text: string }[] = [
    { icon: Users, title: t("welcome.hire.get1_title"), text: t("welcome.hire.get1_text") },
    { icon: Send, title: t("welcome.hire.get2_title"), text: t("welcome.hire.get2_text") },
    { icon: ListOrdered, title: t("welcome.hire.get3_title"), text: t("welcome.hire.get3_text") },
  ];
  const faq = [
    price ? { q: t("welcome.hire.faq_price_q"), a: price === "free" ? t("welcome.employers.price_free") : t("welcome.employers.price_paid") } : null,
    { q: t("welcome.hire.faq_login_q"), a: t("welcome.hire.faq_login_a") },
    { q: t("welcome.employers.faq1_q"), a: t("welcome.employers.faq1_a") },
    { q: t("welcome.employers.faq2_q"), a: t("welcome.employers.faq2_a") },
  ].filter((x): x is { q: string; a: string } => !!x);

  return (
    <div className="flex flex-1 flex-col bg-background pb-28 sm:pb-12">
      <header className="sticky top-0 z-30 border-b border-border bg-card">
        <div className="container-app flex h-14 items-center justify-between gap-3">
          <BrandLogo className="text-lg" label={t("common.app.name")} />
          <LanguageSwitcher />
        </div>
      </header>

      <section className="hero-navy">
        <div className="container-app pb-6 pt-4 sm:py-10">
          <div className="mx-auto max-w-xl">
            <p className="inline-flex items-center rounded-full border border-navy-line px-3 py-1 text-sm font-medium text-navy-muted">
              {price === "free" ? t("welcome.hire.badge_free") : t("welcome.hire.badge")}
            </p>
            <h1 className="mt-2.5 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              {sector ? t(`welcome.hire.titles.${sector}`) : t("welcome.hire.title")} <span className="block text-hero-accent">{t("welcome.hire.title_accent")}</span>
            </h1>
            <p className="mt-2 text-base leading-snug text-navy-muted">{t("welcome.hire.lead")}</p>
            <div className="mt-4">
              <HireComposer initialSector={sector} />
            </div>
          </div>
        </div>
      </section>

      <div className="container-app">
        <div className="mx-auto max-w-xl space-y-10 py-8 sm:py-12">
          <section aria-labelledby="hire-steps">
            <h2 id="hire-steps" className="text-2xl font-semibold tracking-tight">
              {t("welcome.hire.steps_title")}
            </h2>
            <ol className="mt-4 space-y-3">
              {steps.map(({ icon: Icon, title, text }, i) => (
                <li key={title} className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-foreground" aria-hidden>
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 font-semibold leading-snug">
                      <Icon className="size-4 shrink-0 text-primary-ink" aria-hidden />
                      {title}
                    </span>
                    <span className="mt-1 block text-sm leading-snug text-muted-foreground">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="hire-gets">
            <h2 id="hire-gets" className="text-2xl font-semibold tracking-tight">
              {t("welcome.hire.gets_title")}
            </h2>
            <ul className="mt-4 space-y-4">
              {gets.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-ink" aria-hidden>
                    <Icon className="size-5" />
                  </span>
                  <span className="min-w-0 pt-0.5">
                    <span className="block font-semibold leading-snug">{title}</span>
                    <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="hire-faq">
            <h2 id="hire-faq" className="text-2xl font-semibold tracking-tight">
              {t("welcome.hire.faq_title")}
            </h2>
            <div className="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {faq.map(({ q, a }) => (
                <details key={q} className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-semibold leading-snug">
                    {q}
                    <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <p className="px-4 pb-4 text-sm leading-relaxed text-muted-foreground">{a}</p>
                </details>
              ))}
            </div>
          </section>

          <section aria-labelledby="hire-final" className="rounded-2xl border border-border bg-card p-5 text-center shadow-sm">
            <h2 id="hire-final" className="text-xl font-semibold leading-tight">
              {t("welcome.hire.final_title")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("welcome.hire.final_text")}</p>
            <HireJumpButton className="mt-4" />
          </section>

          <p className="text-center text-sm">
            <Link href="/post/worker" className="font-semibold text-primary-ink hover:underline">
              {t("welcome.hire.seeker_link")}
            </Link>
          </p>
        </div>
      </div>

      <HireStickyCta />
    </div>
  );
}
