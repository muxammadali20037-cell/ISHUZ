import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getAdminContext } from "@/features/admin/context";
import { AdminPageHeader, Forbidden, QueryError } from "@/features/admin/components/notes";
import { CatalogAdmin } from "@/features/admin/components/master-catalog-admin";
import { getMasterCategoryCounts } from "@/features/masters/queries";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t("admin.nav.services_catalog")} · ${t("admin.shell.title")}` };
}

/** /admin/xizmatlar — xizmatlar katalogi (0111): bo'limlar, turlar, aniq xizmatlar va sinonimlar. Huquq: categories.manage */
export default async function AdminServiceCatalogPage() {
  const ctx = await getAdminContext();
  const { t } = await getT();
  if (!ctx.can("categories.manage")) return <Forbidden perm="categories.manage" />;
  const db = await createClient();
  const [g, c, s, counts] = await Promise.all([
    db.from("master_groups").select("*").order("sort_order"),
    db.from("master_categories").select("*").order("sort_order"),
    db.from("master_services").select("*").order("sort_order").limit(3000),
    getMasterCategoryCounts(),
  ]);
  const error = g.error?.message ?? c.error?.message ?? s.error?.message ?? null;
  return (
    <div>
      <AdminPageHeader
        title={t("admin.services_catalog.title")}
        subtitle={t("admin.services_catalog.subtitle", { groups: g.data?.length ?? 0, categories: c.data?.length ?? 0, services: s.data?.length ?? 0 })}
        actions={
          <Link href="/admin/xizmatlar/qidiruv" className="inline-flex min-h-10 items-center rounded-xl border border-border bg-card px-3 text-sm font-semibold hover:border-primary/50">
            {t("admin.nav.services_search")}
          </Link>
        }
      />
      <QueryError message={error} />
      <CatalogAdmin
        groups={g.data ?? []}
        categories={c.data ?? []}
        services={s.data ?? []}
        counts={Object.fromEntries(Object.entries(counts ?? {}).map(([k, v]) => [k, v.active]))}
      />
    </div>
  );
}
