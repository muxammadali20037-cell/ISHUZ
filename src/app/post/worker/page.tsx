import { channelEntryRedirect } from "@/features/telegram-channel/entry";
import type { Metadata } from "next";
import { listingImageEnabled } from "@/features/listing-image/server";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getT } from "@/lib/i18n/server";
import { getCategories, getDistricts, getRegions } from "@/lib/reference";
import { getSession } from "@/features/auth/session";
import { Shell } from "@/components/shared/shell";
import { WorkerPost } from "@/features/post/components/worker-post";
import { getListingDays, getPostViewer, getSimpleListingFeatures, getWorkerPrefill } from "@/features/post/queries";
import { getMode } from "@/features/mode/server";
import { ModeGate } from "@/features/mode/components/mode-gate";
import { MASTERS_ENABLED } from "@/features/masters/flags";
import { getServiceTrades } from "@/features/masters/queries";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("easy.worker.page_title"), robots: { index: false } };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * "Ish qidiryapman" — 2 qadamli e'lon (2026-12-01: kasb va joy → o'zingiz haqingizda va joylash). Kirish talab qilinmaydi: hisob faqat joylash paytida so'raladi.
 * Avval foydalanuvchi o'zini tasdiqlaydi ("Ha, men ish qidiryapman") — ish beruvchi adashib o'zi haqida e'lon bermaydi.
 * 0086 (ega, 2026-11-20: "10 ta, 100 ta e'lon joylasin"): ?new=1 — yana bitta e'lon (bo'sh forma); ?listing=<id> — o'z
 * e'lonlaridan birini tahrirlash. Parametrsiz — asosiy e'lon (avvalgidek).
 */
export default async function PostWorkerPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  // kanal postidagi «E'lon berish» (eski postlar) — bosh sahifaga: tanishuv, keyin kanal taklifi
  const fromChannel = channelEntryRedirect(params);
  if (fromChannel) redirect(fromChannel);
  const listingParam = typeof params.listing === "string" ? params.listing : null;
  if (listingParam !== null && !UUID.test(listingParam)) notFound();
  const newListing = !listingParam && params.new === "1";
  const [session, mode] = await Promise.all([getSession(), getMode()]);
  if (session?.profile.is_blocked) redirect("/blocked");
  if (mode !== "worker") {
    return (
      <Shell hideNav>
        <ModeGate variant="post" need="worker" otherHref="/post/vacancy" />
      </Shell>
    );
  }
  // usta kasbi tanlansa — xizmat e'loniga; ?keep=1 — xizmatdan «Yo'q, men ishga kirmoqchiman» bilan qaytgan
  const switchToService = MASTERS_ENABLED && !listingParam && params.keep !== "1";
  const [categories, regions, districts, viewer, prefill, days, features, serviceTrades] = await Promise.all([
    getCategories(),
    getRegions(),
    getDistricts(),
    getPostViewer(session),
    getWorkerPrefill(session, { listingId: listingParam, newListing }),
    getListingDays(),
    getSimpleListingFeatures(),
    switchToService ? getServiceTrades() : null,
  ]);
  // begona yoki yo'q e'lon; kirmagan mehmon — avval kirish (keyin shu e'longa qaytadi)
  if (listingParam && !session) redirect(`/auth?next=${encodeURIComponent(`/post/worker?listing=${listingParam}`)}`);
  if (!prefill) notFound();
  return (
    <Shell hideNav>
      <Suspense>
        <WorkerPost
          categories={categories}
          regions={regions}
          districts={districts}
          viewer={viewer}
          prefill={prefill.draft}
          existing={prefill.existing}
          pricedDays={days.worker}
          customAllowed={features.customProfession}
          listingId={listingParam}
          newListing={newListing}
          imageEnabled={listingImageEnabled()}
          serviceTrades={serviceTrades}
        />
      </Suspense>
    </Shell>
  );
}
