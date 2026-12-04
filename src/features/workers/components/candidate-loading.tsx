"use client";

import { usePathname } from "next/navigation";
import { CandidatePreview, useNavPreview } from "@/components/shared/nav-preview";
import { CandidatePageSkeleton } from "./skeletons";

/**
 * /workers/[id] yuklanayotganda: nomzod kartasidan kelingan bo'lsa — kartadagi ma'lumot bilan (bosilgan zahotigi ko'rinish bilan
 * bir xil, ism yo'qolib-chiqmaydi), aks holda — oddiy skelet. Serverda va birinchi ochilishda — oddiy skelet.
 */
export function CandidateLoading() {
  const preview = useNavPreview(usePathname());
  return preview?.kind === "candidate" ? <CandidatePreview data={preview} /> : <CandidatePageSkeleton />;
}
