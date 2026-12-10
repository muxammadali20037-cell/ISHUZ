import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/features/auth/session";
import { Shell } from "@/components/shared/shell";
import { HireLanding } from "@/features/hire/components/hire-landing";
import { sectorFromSlug } from "@/features/hire/sectors";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  const title = t("welcome.hire.meta_title");
  const description = t("welcome.hire.meta_desc");
  // reklama sahifasi: qidiruvda /for-employers bilan takrorlanmasin; havola ko'rinishi (Telegram, Instagram) — sarlavha va tavsif
  return { title, description, robots: { index: false, follow: true }, openGraph: { title, description } };
}

/**
 * /xodim-kerak — ish beruvchilar reklamasining manzili ("Ko'proq ko'rish" / "Saytga o'tish"). To'liq ekran (Shell bare):
 * panel va menyular yo'q — ish beruvchi faqat vakansiya joylash bilan qoladi. ?soha=kafe|dokon|qurilish|sex|yetkazib-berish|xizmat —
 * har soha reklamasining o'z havolasi (soha tanlangan, sarlavha sohaga mos). Batafsil: features/hire/components/hire-landing.
 */
export default async function HirePage({ searchParams }: { searchParams: Promise<{ soha?: string | string[] }> }) {
  const [session, params] = await Promise.all([getSession(), searchParams]);
  if (session?.profile.is_blocked) redirect("/blocked");
  const supabase = await createClient();
  const { data: paid, error } = await supabase.rpc("listings_paid");
  const price = error ? null : paid ? "paid" : "free";
  return (
    <Shell bare>
      <HireLanding price={price} sector={sectorFromSlug(params.soha)} />
    </Shell>
  );
}
