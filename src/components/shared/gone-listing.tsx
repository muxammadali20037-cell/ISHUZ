import Link from "next/link";
import { Archive, Plus, Search } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { Button } from "@/components/ui/button";
import { Shell } from "@/components/shared/shell";
import { EMPTY_FIND, findHref } from "@/features/find/params";

/**
 * O'chirilgan yoki yopilgan e'lonning havolasi (ega, 2026-12-15: «telegramdan bog'lanish tugmasini bossam "sahifa topilmadi"
 * chiqyapti, to'g'rila»): kanal posti, ulashilgan havola yoki eski xabar orqali kelgan odam xato sahifasini emas — tushuntirish
 * va keyingi qadamni ko'radi: o'sha turdagi boshqa e'lonlar va o'zi e'lon berish. Pastki menyu va sarlavha joyida (Shell).
 * worker — ishchi e'loni (/listing/[id]); vacancy — vakansiya (/jobs/[slug]).
 */
export async function GoneListing({ kind }: { kind: "worker" | "vacancy" }) {
  const { t } = await getT();
  const worker = kind === "worker";
  return (
    <Shell>
      <div className="container-narrow flex min-h-[60dvh] flex-col items-center justify-center py-10 text-center" data-gone-listing={kind}>
        <div className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-primary-soft text-primary-ink">
          <Archive className="size-8" aria-hidden />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight">{t("easy.gone.title")}</h1>
        <p className="mt-2 max-w-sm text-base text-muted-foreground">{t(worker ? "easy.gone.worker_text" : "easy.gone.vacancy_text")}</p>
        <div className="mt-6 flex w-full max-w-sm flex-col gap-2.5">
          <Button asChild size="lg" className="text-base">
            <Link href={findHref(EMPTY_FIND, { mode: worker ? "workers" : "jobs", any: true, region: "all" })} data-gone-more>
              <Search className="size-5" aria-hidden /> {t(worker ? "easy.gone.more_workers" : "easy.gone.more_jobs")}
            </Link>
          </Button>
          {/* ishchi e'lonini ochgan — ko'pincha ish beruvchi (vakansiya joylaydi); vakansiyani ochgan — ish izlovchi */}
          <Button asChild size="lg" variant="outline" className="text-base">
            <Link href={worker ? "/post/vacancy?ai=1" : "/chat?post=offer"} prefetch={false} data-gone-post>
              <Plus className="size-5" aria-hidden /> {t(worker ? "easy.gone.post_vacancy" : "easy.gone.post_self")}
            </Link>
          </Button>
        </div>
      </div>
    </Shell>
  );
}
