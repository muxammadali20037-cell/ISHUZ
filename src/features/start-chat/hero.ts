import "server-only";

import { unstable_cache } from "next/cache";
import { createPublicClient, REFERENCE_CACHE } from "@/lib/supabase/public";

/**
 * Bosh sahifa tepasidagi ko'k oyna o'rniga «qiziqarli nimadir» (ega, 2026-12-24: «rasmmi, videomi?»): eng ko'p qidiriladigan
 * kasblarning tayyor rasmlari (profession_images — bir marta yaratilgan, Supabase'da keshlanadi; yangi rasm yaratilmaydi).
 * Rasm yo'q kasb — o'tkazib yuboriladi; bittasi ham bo'lmasa — oddiy ko'k oyna (avvalgidek).
 */
export const HERO_PROFESSIONS = [
  "sales-sales-assistant",
  "restaurant-cook",
  "driver-driver",
  "plumber-plumber",
  "construction-builder",
  "sewing-seamstress",
  "restaurant-waiter",
  "electrician-electrician",
  "construction-welder",
  "beauty-hairdresser",
  "auto-service-car-mechanic",
  "medicine-nurse",
] as const;

export interface HeroImage {
  /** kasb nomi (sahifa tilida — useT().name) */
  name_uz: string;
  name_ru: string;
  name_en: string | null;
  url: string;
}

const load = unstable_cache(
  async (): Promise<HeroImage[]> => {
    const { data, error } = await createPublicClient()
      .from("profession_nodes")
      .select("slug, name_uz, name_ru, name_en, profession_images(image_url, status)")
      .in("slug", [...HERO_PROFESSIONS]);
    if (error) throw new Error(error.message);
    const bySlug = new Map((data ?? []).map((n) => [n.slug, n]));
    const out: HeroImage[] = [];
    for (const slug of HERO_PROFESSIONS) {
      const n = bySlug.get(slug);
      const imgs = n ? ([] as { image_url: string | null; status: string }[]).concat(n.profession_images ?? []) : [];
      const url = imgs.find((i) => i.status === "ready" && i.image_url)?.image_url;
      if (n && url) out.push({ name_uz: n.name_uz, name_ru: n.name_ru, name_en: n.name_en, url });
    }
    return out;
  },
  ["home:hero-images"],
  REFERENCE_CACHE,
);

export async function getHeroImages(): Promise<HeroImage[]> {
  try {
    return await load();
  } catch (e) {
    console.error("[home] hero images", e instanceof Error ? e.message : e);
    return [];
  }
}
