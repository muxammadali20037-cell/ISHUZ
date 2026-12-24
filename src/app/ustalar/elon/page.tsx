import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { getDistricts, getRegions } from "@/lib/reference";
import { requireSession } from "@/features/auth/session";
import { getPostViewer } from "@/features/post/queries";
import { MastersShell } from "@/features/masters/components/masters-shell";
import { MasterWizard } from "@/features/masters/components/master-wizard";
import { getMasterCategories } from "@/features/masters/queries";
import { getServiceCatalog } from "@/features/masters/service-search";
import { listingImageEnabled } from "@/features/listing-image/server";
import { workerListingHref } from "@/features/masters/trade";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: `${t("masters.form.title_new")} · ${t("masters.name")}`,
    robots: { index: false },
  };
}

/**
 * /ustalar/elon — yangi usta e'loni, oynama-oyna (kirish shart; ?k=<kategoriya> — oldindan tanlangan, xizmatdan boshlanadi;
 * &from=worker — «Ish qidiryapman»da usta kasbi tanlangan, tushuntirish va «ishga kirmoqchiman» qaytishi bilan).
 * Joylash — darhol avtomatik tekshiruv bilan; toza bo'lsa katalogda shu zahoti (ega, 2026-11-17). Tahrirlash — /ustalar/elon/[id].
 */
export default async function MasterNewListingPage({
  searchParams,
}: {
  searchParams: Promise<{ k?: string; from?: string; w?: string }>;
}) {
  const sp = await searchParams;
  const k = typeof sp.k === "string" ? sp.k : null;
  // «Ish qidiryapman»dan usta kasbi bilan kelgan (trade.ts) — kirishdan keyin ham shu yerga
  const fromWorker = sp.from === "worker";
  const fromNew = fromWorker && sp.w === "new";
  const back = new URLSearchParams({ ...(k ? { k } : {}), ...(fromWorker ? { from: "worker" } : {}), ...(fromNew ? { w: "new" } : {}) }).toString();
  const session = await requireSession(`/ustalar/elon${back ? `?${back}` : ""}`);
  const [{ t }, categories, regions, districts, viewer, catalog] = await Promise.all(
    [
      getT(),
      getMasterCategories(),
      getRegions(),
      getDistricts(),
      getPostViewer(session),
      getServiceCatalog(),
    ],
  );
  return (
    <MastersShell search={false} post={false} bar={false}>
      <div className="container-narrow py-5 sm:py-8">
        {categories.length ? (
          <MasterWizard
            userId={session.userId}
            categories={categories}
            groups={catalog.groups}
            catalog={catalog.services.map((s) => ({ ...s, synonyms: [] }))}
            regions={regions}
            districts={districts}
            defaults={{
              firstName: session.profile.first_name ?? "",
              lastName: session.profile.last_name ?? "",
              phone: viewer.phone,
              category: k,
            }}
            fromWorker={fromWorker}
            workerHref={workerListingHref(fromNew)}
            imageEnabled={listingImageEnabled()}
          />
        ) : (
          <p className="rounded-2xl border border-dashed border-border p-6 text-center text-muted-foreground" data-masters-unavailable>
            {t("masters.unavailable_desc")}
          </p>
        )}
      </div>
    </MastersShell>
  );
}
