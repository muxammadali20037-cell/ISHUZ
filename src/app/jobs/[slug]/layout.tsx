import type { ReactNode } from "react";
import { permanentRedirect } from "next/navigation";
import { getVacancySlugRedirect } from "@/features/jobs/queries";
import { isLegacyCyrillicSlug } from "@/features/jobs/slug";

/**
 * Eski kirill manzillar (0101 gacha yaratilgan e'lonlar) — loading.tsx chegarasidan yuqorida yo'naltiriladi, shunda bu
 * haqiqiy 308 bo'ladi (sahifa ichidagi yo'naltirish oqim boshlangach faqat brauzerda ishlaydi, Google esa 200 ko'radi).
 * Yangi manzillar lotincha — ular uchun bazaga so'rov yo'q.
 */
export default async function VacancySlugLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (isLegacyCyrillicSlug(slug)) {
    const moved = await getVacancySlugRedirect(slug);
    if (moved) permanentRedirect(`/jobs/${moved}`);
  }
  return children;
}
