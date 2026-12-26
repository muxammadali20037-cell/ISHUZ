import Link from "next/link";
import { ChevronRight, ShieldAlert } from "lucide-react";
import { getT } from "@/lib/i18n/server";

/** Maqola: belgilar ro'yxati (src/features/seo-pages/articles.ts) */
export const SCAM_ARTICLE_HREF = "/maslahatlar/firibgar-elonlarni-ajratish";

/**
 * Vakansiya sahifasida ish izlovchiga qisqa eslatma (ega, 2026-12-26: «firibgarlikdan himoya»): oldindan pul to'lamang,
 * karta ma'lumoti va SMS kodni aytmang, shubhali e'lonni xabar qiling. Oddiy til, uch qator — qo'rqitmaydi, lekin ko'rinadi.
 * Sahifada ikki marta (telefon / kompyuter joyi) bo'lsa — har biriga boshqa `id`.
 * `report` — shikoyat tugmasi (o'z vakansiyalarimizda); davlat vakansiyasida — yo'q (manbasi ish.mehnat.uz).
 */
export async function SafetyNote({ report, className, id = "xavfsizlik" }: { report?: React.ReactNode; className?: string; id?: string }) {
  const { t } = await getT();
  return (
    <section aria-labelledby={`${id}-title`} className={`rounded-2xl border border-warning/30 bg-warning-soft p-4 text-base ${className ?? ""}`} data-safety-note>
      <h2 id={`${id}-title`} className="flex items-center gap-2 font-bold">
        <ShieldAlert className="size-5 shrink-0 text-warning" aria-hidden /> {t("jobs.safety.title")}
      </h2>
      <ul className="mt-2 space-y-1.5 text-foreground/90">
        <li className="flex gap-2">
          <span aria-hidden>•</span>
          <span>{t("jobs.safety.no_prepay")}</span>
        </li>
        <li className="flex gap-2">
          <span aria-hidden>•</span>
          <span>{t("jobs.safety.no_card")}</span>
        </li>
        <li className="flex gap-2">
          <span aria-hidden>•</span>
          <span>{report ? t("jobs.safety.report") : t("jobs.safety.meet")}</span>
        </li>
      </ul>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        {report}
        <Link href={SCAM_ARTICLE_HREF} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary-ink hover:underline">
          {t("jobs.safety.article")} <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
