import { Sparkles } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { LoadingShell } from "@/components/shared/app-frame";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Xizmat qidiruvi yuklanayotganda (AI tushunishi bir necha soniya olishi mumkin): bosilgan zahoti «Qidirilmoqda…» va
 * natijalar skeleti — sahifa "qotib qolgan"dek ko'rinmaydi (ega: "umuman qotmasin").
 */
export default async function MastersSearchLoading() {
  const { t } = await getT();
  return (
    <LoadingShell>
      <div className="container-wide space-y-4 py-4 sm:py-6" aria-busy="true" data-masters-search-loading>
        <Skeleton className="h-16 w-full max-w-3xl rounded-2xl" />
        <p className="inline-flex items-center gap-2 text-base font-semibold text-primary-ink" role="status">
          <Sparkles className="size-5 animate-pulse" aria-hidden /> {t("masters.catalog.searching")}
        </p>
        <Skeleton className="h-8 w-64 max-w-full" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-72 rounded-2xl" />
          ))}
        </div>
      </div>
    </LoadingShell>
  );
}
