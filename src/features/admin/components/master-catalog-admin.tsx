"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Pencil, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/label";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/checkbox";
import { RefFormSheet } from "./ref-form";
import { useAdminAction } from "./use-admin-action";
import type { Tables } from "@/types/database.types";
import { correctMasterSearch, deleteMasterService, saveMasterCategory, saveMasterGroup, saveMasterService } from "@/features/masters/admin-catalog-actions";
import { CategoryIcon, MASTER_ICON_KEYS } from "@/features/masters/components/category-icon";

/**
 * Admin: xizmatlar katalogi (0111). Bo'lim → tur → aniq xizmat; har birini tahrirlash, xizmat qo'shish/o'chirish,
 * sinonimlar (qidiruv lug'ati), davriylik, litsenziya (tibbiy — «Malakasi tekshirilmagan»).
 */
type Group = Tables<"master_groups">;
type Category = Tables<"master_categories">;
type Service = Tables<"master_services">;
type Frequency = Service["frequency"];
const FREQS: Frequency[] = ["daily", "weekly", "monthly", "few_per_year", "once", "on_demand"];

interface Names {
  slug: string;
  name_uz: string;
  name_ru: string;
  name_en: string;
  name_oz: string;
}

function NamesFields({ v, onChange, slugLocked }: { v: Names; onChange: (n: Names) => void; slugLocked: boolean }) {
  const { t } = useT();
  return (
    <>
      <Field label="Slug" htmlFor="mc-slug" description={t("admin.services_catalog.slug_hint")}>
        <Input id="mc-slug" value={v.slug} disabled={slugLocked} onChange={(e) => onChange({ ...v, slug: e.target.value.toLowerCase() })} />
      </Field>
      {(["name_uz", "name_ru", "name_en", "name_oz"] as const).map((k) => (
        <Field key={k} label={t(`admin.services_catalog.${k}`)} htmlFor={`mc-${k}`}>
          <Input id={`mc-${k}`} value={v[k]} onChange={(e) => onChange({ ...v, [k]: e.target.value })} />
        </Field>
      ))}
    </>
  );
}

const num = (s: string) => Math.max(0, Math.min(10000, Number.parseInt(s, 10) || 0));

export function CatalogAdmin({ groups, categories, services, counts }: { groups: Group[]; categories: Category[]; services: Service[]; counts: Record<string, number> }) {
  const { t, name } = useT();
  const { pending, run } = useAdminAction();
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState("");
  const [svc, setSvc] = useState<(Omit<Service, "id" | "created_at" | "updated_at"> & { id: string | null; synText: string }) | null>(null);
  const [cat, setCat] = useState<(Omit<Category, "id"> & { id: string | null }) | null>(null);
  const [grp, setGrp] = useState<(Omit<Group, "id" | "created_at"> & { id: string | null }) | null>(null);
  const [del, setDel] = useState<Service | null>(null);

  const q = filter.trim().toLowerCase();
  const visible = useMemo(() => {
    if (!q) return null;
    return new Set(
      services
        .filter((s) => [s.name_uz, s.name_ru, s.name_en, s.slug, ...s.synonyms].some((x) => x.toLowerCase().includes(q)))
        .map((s) => s.id),
    );
  }, [q, services]);

  const toggle = (id: string) => {
    const next = new Set(open);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setOpen(next);
  };
  const editService = (s: Service | null, categoryId: string) =>
    setSvc(
      s
        ? { ...s, synText: s.synonyms.join(", ") }
        : {
            id: null,
            category_id: categoryId,
            slug: "",
            name_uz: "",
            name_ru: "",
            name_en: "",
            name_oz: "",
            synonyms: [],
            synText: "",
            frequency: "on_demand",
            licensed: false,
            sort_order: (services.filter((x) => x.category_id === categoryId).length + 1) * 10,
            is_active: true,
          },
    );
  const submitService = () => {
    if (!svc) return;
    const { synText, ...rest } = svc;
    run(() => saveMasterService({ ...rest, synonyms: synText.split(/[,;\n]+/) }), { success: t("admin.common.saved"), onOk: () => setSvc(null) });
  };
  const submitCategory = () => {
    if (!cat) return;
    run(() => saveMasterCategory(cat), { success: t("admin.common.saved"), onOk: () => setCat(null) });
  };
  const submitGroup = () => {
    if (!grp) return;
    run(() => saveMasterGroup(grp), { success: t("admin.common.saved"), onOk: () => setGrp(null) });
  };

  const known = new Set(groups.map((g) => g.id));
  return (
    <div className="space-y-4" data-catalog-admin>
      <div className="flex flex-wrap items-end gap-2">
        <Field label={t("admin.services_catalog.filter")} htmlFor="mc-filter" className="min-w-60 flex-1">
          <Input id="mc-filter" type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="kran, printer, ukol…" />
        </Field>
        <Button
          variant="secondary"
          onClick={() =>
            setCat({ id: null, group_id: groups[0]?.id ?? null, slug: "", name_uz: "", name_ru: "", name_en: "", name_oz: "", icon: "wrench", licensed: false, sort_order: 500, is_active: true })
          }
        >
          <Plus className="size-4" /> {t("admin.services_catalog.add_category")}
        </Button>
      </div>

      {groups.map((g) => {
        const cats = categories.filter((c) => c.group_id === g.id || (g.slug === "other" && (!c.group_id || !known.has(c.group_id))));
        return (
          <section key={g.id} className="rounded-2xl border border-border bg-card" data-admin-group={g.slug}>
            <header className="flex items-center gap-2 border-b border-border px-3 py-2">
              <CategoryIcon icon={g.icon} className="size-5 text-primary-ink" />
              <h2 className="text-base font-bold">{name(g)}</h2>
              {!g.is_active ? <Badge variant="outline">{t("admin.services_catalog.inactive")}</Badge> : null}
              <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setGrp({ ...g })} aria-label={t("common.actions.edit")}>
                <Pencil className="size-4" />
              </Button>
            </header>
            <ul className="divide-y divide-border">
              {cats.map((c) => {
                const list = services.filter((s) => s.category_id === c.id && (!visible || visible.has(s.id)));
                if (visible && !list.length) return null;
                const isOpen = open.has(c.id) || !!visible;
                return (
                  <li key={c.id} data-admin-category={c.slug}>
                    <div className="flex items-center gap-2 px-3 py-2">
                      <button type="button" onClick={() => toggle(c.id)} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 text-left" aria-expanded={isOpen}>
                        {isOpen ? <ChevronDown className="size-4 shrink-0" /> : <ChevronRight className="size-4 shrink-0" />}
                        <CategoryIcon icon={c.icon} className="size-4 shrink-0 text-primary-ink" />
                        <span className="truncate font-semibold">{name(c)}</span>
                        <span className="shrink-0 text-sm text-muted-foreground">
                          · {t("admin.services_catalog.services_count", { count: services.filter((s) => s.category_id === c.id).length })} ·{" "}
                          {t("admin.services_catalog.listings_count", { count: counts[c.id] ?? 0 })}
                        </span>
                        {c.licensed ? <ShieldAlert className="size-4 shrink-0 text-warning" aria-label={t("masters.catalog.license_badge")} /> : null}
                        {!c.is_active ? <Badge variant="outline">{t("admin.services_catalog.inactive")}</Badge> : null}
                      </button>
                      <Button size="sm" variant="ghost" onClick={() => setCat({ ...c })} aria-label={t("common.actions.edit")}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => editService(null, c.id)} data-admin-add-service>
                        <Plus className="size-4" /> {t("admin.services_catalog.add_service")}
                      </Button>
                    </div>
                    {isOpen ? (
                      <ul className="space-y-1 px-3 pb-3 pl-10">
                        {list.map((s) => (
                          <li key={s.id} className="flex items-center gap-2 rounded-xl bg-background px-3 py-2 text-sm" data-admin-service={s.slug}>
                            <span className="min-w-0 flex-1">
                              <span className="font-semibold">{s.name_uz}</span> <span className="text-muted-foreground">/ {s.name_ru}</span>
                              <span className="block truncate text-xs text-muted-foreground">
                                {t(`masters.catalog.freq_${s.frequency}`)}
                                {s.synonyms.length ? ` · ${s.synonyms.slice(0, 6).join(", ")}${s.synonyms.length > 6 ? "…" : ""}` : ""}
                              </span>
                            </span>
                            {s.licensed ? <ShieldAlert className="size-4 shrink-0 text-warning" aria-label={t("masters.catalog.license_badge")} /> : null}
                            {!s.is_active ? <Badge variant="outline">{t("admin.services_catalog.inactive")}</Badge> : null}
                            <Button size="sm" variant="ghost" onClick={() => editService(s, c.id)} aria-label={t("common.actions.edit")}>
                              <Pencil className="size-4" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setDel(s)} aria-label={t("common.actions.delete")}>
                              <Trash2 className="size-4" />
                            </Button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {svc ? (
        <RefFormSheet open onOpenChange={(o) => !o && setSvc(null)} title={svc.id ? t("admin.services_catalog.edit_service") : t("admin.services_catalog.add_service")} pending={pending} onSubmit={submitService}>
          <Field label={t("admin.services_catalog.category")}>
            <Select value={svc.category_id} onChange={(e) => setSvc({ ...svc, category_id: e.target.value })} options={categories.map((c) => ({ value: c.id, label: name(c) }))} />
          </Field>
          <NamesFields v={svc} onChange={(n) => setSvc({ ...svc, ...n })} slugLocked={!!svc.id} />
          <Field label={t("admin.services_catalog.synonyms")} description={t("admin.services_catalog.synonyms_hint")} htmlFor="mc-syn">
            <Textarea id="mc-syn" rows={3} value={svc.synText} onChange={(e) => setSvc({ ...svc, synText: e.target.value })} placeholder="kran oqyapti, smesitel, кран" />
          </Field>
          <Field label={t("admin.services_catalog.frequency")}>
            <Select value={svc.frequency} onChange={(e) => setSvc({ ...svc, frequency: e.target.value as Frequency })} options={FREQS.map((f) => ({ value: f, label: t(`masters.catalog.freq_${f}`) }))} />
          </Field>
          <Field label={t("admin.services_catalog.licensed")} description={t("admin.services_catalog.licensed_hint")}>
            <Switch checked={svc.licensed} onCheckedChange={(b) => setSvc({ ...svc, licensed: b })} />
          </Field>
          <Field label={t("admin.ref.sort_order")} htmlFor="mc-sort">
            <Input id="mc-sort" inputMode="numeric" value={String(svc.sort_order)} onChange={(e) => setSvc({ ...svc, sort_order: num(e.target.value) })} />
          </Field>
          <Field label={t("admin.services_catalog.active")}>
            <Switch checked={svc.is_active} onCheckedChange={(b) => setSvc({ ...svc, is_active: b })} />
          </Field>
        </RefFormSheet>
      ) : null}

      {cat ? (
        <RefFormSheet open onOpenChange={(o) => !o && setCat(null)} title={cat.id ? t("admin.services_catalog.edit_category") : t("admin.services_catalog.add_category")} pending={pending} onSubmit={submitCategory}>
          <Field label={t("admin.services_catalog.group")}>
            <Select value={cat.group_id ?? ""} onChange={(e) => setCat({ ...cat, group_id: e.target.value || null })} options={groups.map((g) => ({ value: g.id, label: name(g) }))} />
          </Field>
          <NamesFields v={cat} onChange={(n) => setCat({ ...cat, ...n })} slugLocked={!!cat.id} />
          <Field label={t("admin.services_catalog.icon")}>
            <div className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-ink">
                <CategoryIcon icon={cat.icon} className="size-5" />
              </span>
              <Select value={cat.icon} onChange={(e) => setCat({ ...cat, icon: e.target.value })} options={MASTER_ICON_KEYS.map((i) => ({ value: i, label: i }))} />
            </div>
          </Field>
          <Field label={t("admin.services_catalog.licensed")} description={t("admin.services_catalog.licensed_hint")}>
            <Switch checked={cat.licensed} onCheckedChange={(b) => setCat({ ...cat, licensed: b })} />
          </Field>
          <Field label={t("admin.ref.sort_order")} htmlFor="mc-csort">
            <Input id="mc-csort" inputMode="numeric" value={String(cat.sort_order)} onChange={(e) => setCat({ ...cat, sort_order: num(e.target.value) })} />
          </Field>
          <Field label={t("admin.services_catalog.active")}>
            <Switch checked={cat.is_active} onCheckedChange={(b) => setCat({ ...cat, is_active: b })} />
          </Field>
        </RefFormSheet>
      ) : null}

      {grp ? (
        <RefFormSheet open onOpenChange={(o) => !o && setGrp(null)} title={t("admin.services_catalog.edit_group")} pending={pending} onSubmit={submitGroup}>
          <NamesFields v={grp} onChange={(n) => setGrp({ ...grp, ...n })} slugLocked={!!grp.id} />
          <Field label={t("admin.services_catalog.icon")}>
            <div className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-ink">
                <CategoryIcon icon={grp.icon} className="size-5" />
              </span>
              <Select value={grp.icon} onChange={(e) => setGrp({ ...grp, icon: e.target.value })} options={MASTER_ICON_KEYS.map((i) => ({ value: i, label: i }))} />
            </div>
          </Field>
          <Field label={t("admin.ref.sort_order")} htmlFor="mc-gsort">
            <Input id="mc-gsort" inputMode="numeric" value={String(grp.sort_order)} onChange={(e) => setGrp({ ...grp, sort_order: num(e.target.value) })} />
          </Field>
          <Field label={t("admin.services_catalog.active")}>
            <Switch checked={grp.is_active} onCheckedChange={(b) => setGrp({ ...grp, is_active: b })} />
          </Field>
        </RefFormSheet>
      ) : null}

      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        title={t("admin.ref.delete_title", { name: del?.name_uz ?? "" })}
        description={t("admin.services_catalog.delete_desc")}
        confirmLabel={t("common.actions.delete")}
        cancelLabel={t("common.actions.cancel")}
        destructive
        loading={pending}
        onConfirm={() => {
          if (del) run(() => deleteMasterService({ id: del.id }), { success: t("admin.common.deleted"), onOk: () => setDel(null) });
        }}
      />
    </div>
  );
}

/** Qidiruv statistikasi: noto'g'ri tushunilgan so'rovni to'g'ri xizmatga bog'lash (so'rov sinonimga qo'shiladi) */
export function SearchCorrect({
  logId,
  categories,
  services,
  current,
}: {
  logId: number;
  categories: Pick<Category, "id" | "slug" | "name_uz" | "name_ru" | "name_en" | "name_oz">[];
  services: Pick<Service, "id" | "category_id" | "name_uz" | "name_ru" | "name_en" | "name_oz">[];
  current: string | null;
}) {
  const { t, name } = useT();
  const { pending, run } = useAdminAction();
  const [value, setValue] = useState(current ?? "");
  const options = categories.flatMap((c) => [
    { value: `c:${c.id}`, label: `${name(c)} — ${t("admin.services_catalog.whole_category")}` },
    ...services.filter((s) => s.category_id === c.id).map((s) => ({ value: `s:${s.id}`, label: `${name(c)} › ${name(s)}` })),
  ]);
  return (
    <div className="flex min-w-0 items-center gap-2" data-search-correct={logId}>
      <Select aria-label={t("admin.services_catalog.correct_to")} value={value} onChange={(e) => setValue(e.target.value)} options={options} placeholder="—" className="min-w-0 flex-1" />
      <Button
        size="sm"
        disabled={!value || pending}
        onClick={() =>
          run(
            () =>
              correctMasterSearch({
                logId,
                categoryId: value.startsWith("c:") ? value.slice(2) : null,
                serviceId: value.startsWith("s:") ? value.slice(2) : null,
              }),
            { success: t("admin.services_catalog.corrected") },
          )
        }
      >
        {t("admin.services_catalog.correct")}
      </Button>
    </div>
  );
}
