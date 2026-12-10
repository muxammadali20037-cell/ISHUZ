import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCategories } from "@/lib/reference";
import { getAdminContext } from "@/features/admin/context";
import { getProfessionTrail } from "@/features/professions/queries";
import { CategoryIcon } from "@/components/shared/category-icon";
import { AdminPageHeader, Forbidden, QueryError } from "@/features/admin/components/notes";
import { ProfessionTreeManager, type AdminNode } from "@/features/admin/components/profession-tree-manager";
import { ProfessionImagesCard } from "@/features/admin/components/profession-images-card";

/** kasb rasmlarini oldindan yaratish (server action): bir bosishda bir nechta rasm, har biri 20–60 s */
export const maxDuration = 300;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t("admin.nav.professions")} · ${t("admin.shell.title")}` };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminProfessionsPage({ searchParams }: { searchParams: Promise<{ category?: string; node?: string }> }) {
  const ctx = await getAdminContext();
  const { t, name } = await getT();
  if (!ctx.can("categories.manage")) return <Forbidden perm="categories.manage" />;
  const sp = await searchParams;
  const categories = await getCategories();
  const category = UUID.test(sp.category ?? "") ? categories.find((c) => c.id === sp.category) : undefined;

  if (!category) {
    const supabase = await createClient();
    const [{ count: ready }, { data: latest }, { count: total }, { count: readyAll }, { data: settings }] = await Promise.all([
      supabase.from("profession_images").select("node_id", { count: "exact", head: true }).eq("status", "ready"),
      supabase.from("profession_images").select("node_id, image_url").eq("status", "ready").order("updated_at", { ascending: false }).limit(8),
      supabase.from("profession_nodes").select("id", { count: "exact", head: true }).eq("selectable", true).eq("is_active", true),
      supabase
        .from("profession_images")
        .select("node_id, profession_nodes!inner(id)", { count: "exact", head: true })
        .eq("status", "ready")
        .eq("profession_nodes.selectable", true)
        .eq("profession_nodes.is_active", true),
      // yopiq sozlamalar (is_public = false) — sahifa faqat categories.manage uchun ochiladi (yuqorida tekshirilgan)
      createAdminClient().from("app_settings").select("key, value").in("key", ["profession_images_backfill", "profession_images_backfill_daily"]),
    ]);
    const setting = (key: string) => settings?.find((r) => r.key === key)?.value;
    const backfill = { total: total ?? 0, ready: readyAll ?? 0, on: setting("profession_images_backfill") === true, daily: Number(setting("profession_images_backfill_daily") ?? 300) || 300 };
    const ids = (latest ?? []).map((r) => r.node_id);
    const { data: named } = ids.length ? await supabase.from("profession_nodes").select("id, name_uz, name_ru, name_en").in("id", ids) : { data: [] };
    const names = new Map((named ?? []).map((n) => [n.id, name(n)]));
    const items = (latest ?? []).filter((r) => r.image_url).map((r) => ({ nodeId: r.node_id, url: r.image_url as string, name: names.get(r.node_id) ?? "—" }));
    return (
      <div>
        <AdminPageHeader title={t("admin.professions.title")} subtitle={t("admin.professions.subtitle")} />
        <ProfessionImagesCard ready={ready ?? 0} items={items} canManage={ctx.can("categories.manage")} backfill={backfill} />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <Link key={c.id} href={`/admin/professions?category=${c.id}`} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 font-medium hover:border-primary">
              <CategoryIcon name={c.icon} className="size-5 text-primary-ink" />
              {name(c)}
            </Link>
          ))}
        </div>
      </div>
    );
  }

  const nodeId = UUID.test(sp.node ?? "") ? sp.node! : null;
  const supabase = await createClient();
  let q = supabase
    .from("profession_nodes")
    .select("id, parent_id, category_id, name_uz, name_ru, name_en, icon, aliases, selectable, is_popular, is_active, sort_order")
    .order("sort_order")
    .order("name_uz")
    .limit(2000);
  q = nodeId ? q.eq("parent_id", nodeId) : q.is("parent_id", null).eq("category_id", category.id);
  const [{ data: rows, error }, { data: stats }, trail] = await Promise.all([
    q,
    supabase.rpc("admin_profession_node_stats", nodeId ? { p_parent_id: nodeId } : { p_category_id: category.id }),
    getProfessionTrail(nodeId),
  ]);
  const ids = (rows ?? []).map((r) => r.id);
  const { data: kids } = ids.length ? await supabase.from("profession_nodes").select("parent_id").in("parent_id", ids).limit(10000) : { data: [] };
  const childCount = new Map<string, number>();
  for (const k of kids ?? []) if (k.parent_id) childCount.set(k.parent_id, (childCount.get(k.parent_id) ?? 0) + 1);
  const statMap = new Map((stats ?? []).map((s) => [s.id, s]));
  const nodes: AdminNode[] = (rows ?? []).map((r) => ({
    ...r,
    children: childCount.get(r.id) ?? 0,
    vacancies: Number(statMap.get(r.id)?.vacancies ?? 0),
    profiles: Number(statMap.get(r.id)?.profiles ?? 0),
  }));
  const crumbs = [{ id: "", name: name(category) }, ...trail.map((x) => ({ id: x.id, name: name(x) }))];

  return (
    <div>
      <AdminPageHeader title={t("admin.professions.title")} subtitle={t("admin.professions.subtitle")} />
      <QueryError message={error?.message ?? null} />
      <ProfessionTreeManager
        categoryId={category.id}
        parent={trail.length ? { id: trail.at(-1)!.id, name: name(trail.at(-1)!) } : null}
        trail={crumbs}
        nodes={nodes}
        canManage={ctx.can("categories.manage")}
      />
    </div>
  );
}
