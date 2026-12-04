"use client";

import { usePathname } from "next/navigation";
import { VacancyPreview, useNavPreview } from "@/components/shared/nav-preview";
import { VacancyDetailSkeleton } from "./skeletons";

/**
 * /jobs/[slug] yuklanayotganda: kartadan kelingan bo'lsa — kartadagi ma'lumot bilan (bosilgan zahotigi ko'rinish bilan bir xil,
 * sarlavha yo'qolib-chiqmaydi), aks holda — oddiy skelet. Serverda va birinchi ochilishda — oddiy skelet.
 */
export function VacancyLoading() {
  const preview = useNavPreview(usePathname());
  return preview?.kind === "vacancy" ? <VacancyPreview data={preview} /> : <VacancyDetailSkeleton />;
}
