import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { formatRelative } from "@/lib/format/core";
import { createClient } from "@/lib/supabase/server";
import { getAdminContext } from "@/features/admin/context";
import { AdminPageHeader, Forbidden, QueryError } from "@/features/admin/components/notes";
import { SearchCorrect } from "@/features/admin/components/master-catalog-admin";
import { cn } from "@/lib/utils";

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86400_000).toISOString();
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t("admin.nav.services_search")} · ${t("admin.shell.title")}` };
}

/**
 * /admin/xizmatlar/qidiruv — xizmatlar qidiruvi statistikasi (0111; ega, 2026-12-17: "AI qidiruv statistikasi, AI xatosini
 * tuzatish"): oxirgi 30 kun — jami, topilgani, AI ulushi, aniqlovchi savol; ko'p qidirilgan; natijasiz va AI tushungan so'rovlar —
 * har biri uchun «to'g'ri xizmat» tanlanadi (so'rov o'sha xizmat sinonimlariga qo'shiladi). Huquq: categories.manage.
 */
export default async function AdminServiceSearchPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const ctx = await getAdminContext();
  const { t, name, locale } = await getT();
  if (!ctx.can("categories.manage")) return <Forbidden perm="categories.manage" />;
  const tab = (await searchParams).tab === "ai" ? "ai" : (await searchParams).tab === "top" ? "top" : "none";
  const db = await createClient();
  const since = daysAgoIso(30);
  const [logs, cats, svcs] = await Promise.all([
    db
      .from("master_search_logs")
      .select("id, created_at, query, source, category_id, service_id, clarify, result_count, corrected_category_id, corrected_service_id, details")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(3000),
    db.from("master_categories").select("id, slug, name_uz, name_ru, name_en, name_oz").order("sort_order"),
    db.from("master_services").select("id, category_id, name_uz, name_ru, name_en, name_oz").eq("is_active", true).order("sort_order"),
  ]);
  const rows = logs.data ?? [];
  const catById = new Map((cats.data ?? []).map((c) => [c.id, c]));
  const svcById = new Map((svcs.data ?? []).map((s) => [s.id, s]));
  const total = rows.length;
  const found = rows.filter((r) => r.result_count > 0).length;
  const ai = rows.filter((r) => r.source === "ai").length;
  const none = rows.filter((r) => r.source === "none").length;
  const clarify = rows.filter((r) => r.clarify).length;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);

  const top = [...rows.reduce((m, r) => m.set(r.query.toLowerCase(), (m.get(r.query.toLowerCase()) ?? 0) + 1), new Map<string, number>())]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30);
  const list = tab === "ai" ? rows.filter((r) => r.source === "ai") : rows.filter((r) => r.result_count === 0 || r.source === "none");
  const understood = (r: (typeof rows)[number]) => {
    const s = r.corrected_service_id ?? r.service_id;
    const c = r.corrected_category_id ?? r.category_id;
    if (s && svcById.get(s)) return `${name(catById.get(svcById.get(s)!.category_id))} › ${name(svcById.get(s))}`;
    return c ? name(catById.get(c)) : "—";
  };
  const tabLink = (key: string, label: string) => (
    <Link
      href={key === "none" ? "/admin/xizmatlar/qidiruv" : `/admin/xizmatlar/qidiruv?tab=${key}`}
      className={cn("inline-flex min-h-10 items-center rounded-full border px-3 text-sm font-semibold", tab === key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card")}
      aria-current={tab === key ? "page" : undefined}
    >
      {label}
    </Link>
  );

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("admin.services_catalog.search_title")}
        subtitle={t("admin.services_catalog.search_subtitle")}
        actions={
          <Link href="/admin/xizmatlar" className="inline-flex min-h-10 items-center rounded-xl border border-border bg-card px-3 text-sm font-semibold hover:border-primary/50">
            {t("admin.nav.services_catalog")}
          </Link>
        }
      />
      <QueryError message={logs.error?.message ?? null} />
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5" data-search-stats>
        {[
          [t("admin.services_catalog.stat_total"), String(total)],
          [t("admin.services_catalog.stat_found"), `${pct(found)}%`],
          [t("admin.services_catalog.stat_ai"), `${pct(ai)}%`],
          [t("admin.services_catalog.stat_none"), `${pct(none)}%`],
          [t("admin.services_catalog.stat_clarify"), `${pct(clarify)}%`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-border bg-card p-3">
            <dt className="text-sm text-muted-foreground">{k}</dt>
            <dd className="text-2xl font-extrabold">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        {tabLink("none", t("admin.services_catalog.tab_none"))}
        {tabLink("ai", t("admin.services_catalog.tab_ai"))}
        {tabLink("top", t("admin.services_catalog.tab_top"))}
      </div>
      {tab === "top" ? (
        <ol className="divide-y divide-border rounded-2xl border border-border bg-card" data-search-top>
          {top.map(([q, n]) => (
            <li key={q} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <span className="min-w-0 truncate">{q}</span>
              <span className="shrink-0 font-bold">{n}</span>
            </li>
          ))}
          {!top.length ? <li className="px-4 py-6 text-center text-muted-foreground">{t("admin.services_catalog.empty")}</li> : null}
        </ol>
      ) : (
        <ul className="space-y-2" data-search-list={tab}>
          {list.slice(0, 200).map((r) => (
            <li key={r.id} className="grid gap-2 rounded-2xl border border-border bg-card p-3 lg:grid-cols-[1fr_1fr_minmax(18rem,1.2fr)] lg:items-center" data-search-log={r.id}>
              <div className="min-w-0">
                <p className="font-semibold [overflow-wrap:anywhere]">{r.query}</p>
                <p className="text-xs text-muted-foreground">
                  {formatRelative(r.created_at, locale)} · {t(`admin.services_catalog.source_${r.source}`)} · {t("admin.services_catalog.results", { count: r.result_count })}
                  {r.clarify ? ` · ${t("admin.services_catalog.asked")}` : ""}
                </p>
              </div>
              <p className="text-sm">
                {understood(r)}
                {r.corrected_category_id || r.corrected_service_id ? (
                  <span className="ml-2 rounded-full bg-success-soft px-2 py-0.5 text-xs font-bold">{t("admin.services_catalog.corrected")}</span>
                ) : null}
              </p>
              <SearchCorrect logId={r.id} categories={cats.data ?? []} services={svcs.data ?? []} current={null} />
            </li>
          ))}
          {!list.length ? <li className="rounded-2xl border border-dashed border-border p-6 text-center text-muted-foreground">{t("admin.services_catalog.empty")}</li> : null}
        </ul>
      )}
    </div>
  );
}
