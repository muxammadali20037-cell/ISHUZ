import "server-only";

import { createPublicClient } from "@/lib/supabase/public";
import { getDistricts, getRegions } from "@/lib/reference";
import { getT } from "@/lib/i18n/server";
import { reportError } from "@/lib/monitoring";
import type { Json } from "@/types/database.types";
import { govSource, govText, govTitle, prettyOrg, type GovSource } from "./format";

/** Davlat bazasidagi vakansiya kartasi (ish.mehnat.uz / osonish.uz / vacancy.gov.uz) — tayyor matnlar bilan */
export interface GovCardData {
  id: number;
  externalId: number;
  source: GovSource;
  title: string;
  company: string;
  place: string;
  salary: number | null;
  slots: number;
  date: string | null;
}

export interface GovSearch {
  nodeId?: string | null;
  text?: string | null;
  regionId?: string | null;
  districtId?: string | null;
  limit?: number;
  offset?: number;
  salaryMin?: number | null;
}

export type GovResult = { ok: true; items: GovCardData[]; total: number } | { ok: false };

async function placeNamer() {
  const [{ name, t }, regions, districts] = await Promise.all([getT(), getRegions(), getDistricts()]);
  const r = new Map(regions.map((x) => [x.id, x]));
  const d = new Map(districts.map((x) => [x.id, x]));
  return (regionId: string | null, districtId: string | null): string => {
    const region = regionId ? r.get(regionId) : undefined;
    const district = districtId ? d.get(districtId) : undefined;
    if (district && region) return `${name(district)}, ${name(region)}`;
    if (region) return name(region);
    return t("easy.location.whole_country");
  };
}

/** Qidiruv: kasb (ichki yo'nalishlari bilan) / matn / hudud. Xato bo'lsa — { ok: false } (sahifa o'z natijalarini ko'rsataveradi) */
export async function searchGov(q: GovSearch): Promise<GovResult> {
  const db = createPublicClient();
  const { data, error } = await db.rpc("search_gov_vacancies", {
    p_node_id: q.nodeId ?? null,
    p_text: q.text?.trim() ? q.text.trim().slice(0, 80) : null,
    p_region_id: q.regionId ?? null,
    p_district_id: q.districtId ?? null,
    p_limit: Math.max(1, Math.min(q.limit ?? 10, 50)),
    p_offset: Math.max(0, q.offset ?? 0),
    p_salary_min: q.salaryMin && q.salaryMin > 0 ? Math.round(q.salaryMin) : null,
  });
  if (error) {
    // jadval hali yo'q (migratsiya qo'llanmagan) — jim; boshqa xato — xabar
    if (error.code !== "PGRST202" && error.code !== "42P01")
      void reportError(new Error(`${error.code ?? "?"} ${error.message ?? ""}`.trim()), { where: "gov-search" });
    return { ok: false };
  }
  const { locale, t } = await getT();
  const place = await placeNamer();
  const rows = data ?? [];
  // yakka tartibdagi tadbirkor — nomi saqlanmaydi (shaxs ismi)
  const org = (name: string) => (name.trim() ? govText(prettyOrg(name), locale) : t("easy.gov.yatt"));
  return {
    ok: true,
    total: rows[0]?.total ?? 0,
    items: rows.map((r) => ({
      id: r.id,
      externalId: r.external_id,
      source: govSource(r.source),
      title: govTitle({ title: r.title, title_ru: r.title_ru, title_orig: r.title_orig }, locale),
      company: org(r.company),
      place: place(r.region_id, r.district_id),
      salary: r.salary,
      slots: r.slots,
      date: r.date_start,
    })),
  };
}

export interface GovDetail extends GovCardData {
  regionId: string | null;
  nodeId: string | null;
  duties: string | null;
  requirements: string | null;
  conditions: string | null;
  specialties: string | null;
  benefits: string | null;
  education: string | null;
  experience: number | null;
  languages: string | null;
  hideSalary: boolean;
  /** vacancy.gov.uz tanlovi: ariza qabulining oxirgi kuni (YYYY-MM-DD) */
  deadline: string | null;
}

function str(j: Record<string, Json | undefined>, k: string): string | null {
  const v = j[k];
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

/** Bitta vakansiya (faqat faol — RLS) */
export async function getGov(id: number): Promise<GovDetail | null> {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const db = createPublicClient();
  const { data, error } = await db
    .from("gov_vacancies")
    .select("id, external_id, source, title, title_lat, title_ru, company_lat, region_id, district_id, salary, slots, date_start, node_id, detail")
    .eq("id", id)
    .eq("active", true)
    .maybeSingle();
  if (error || !data) return null;
  const { locale, t } = await getT();
  const place = await placeNamer();
  const d = (data.detail && typeof data.detail === "object" && !Array.isArray(data.detail) ? data.detail : {}) as Record<string, Json | undefined>;
  const tx = (k: string) => {
    const v = str(d, k);
    return v ? govText(v, locale) : null;
  };
  const source = govSource(data.source);
  const stop = str(d, "date_stop");
  return {
    id: data.id,
    externalId: data.external_id,
    source,
    title: govTitle(
      {
        title: data.title_lat,
        title_ru: data.title_ru,
        title_orig: data.title,
      },
      locale,
    ),
    company: data.company_lat.trim() ? govText(prettyOrg(data.company_lat), locale) : t("easy.gov.yatt"),
    place: place(data.region_id, data.district_id),
    regionId: data.region_id,
    nodeId: data.node_id,
    salary: data.salary,
    slots: data.slots,
    date: data.date_start,
    duties: tx("duties"),
    requirements: tx("requirements"),
    conditions: tx("conditions"),
    specialties: tx("specialties"),
    benefits: tx("benefits"),
    education: str(d, "education"),
    experience: typeof d.experience === "number" ? d.experience : null,
    languages: str(d, "languages"),
    hideSalary: d.hide_salary === true,
    deadline: source === "davxizmat" && stop && /^\d{4}-\d{2}-\d{2}$/.test(stop) ? stop : null,
  };
}

/**
 * Faol davlat vakansiyalari soni (bosh sahifadagi «Davlat tashkilotlarida ish» kartochkasi). Kesh yo'q: qisman indeks bo'yicha
 * sanash millisekundlar, import esa son o'zgarganini darhol ko'rsatsin. Xato — 0 (kartochka ko'rinmaydi).
 */
export async function getGovTotal(): Promise<number> {
  try {
    const { count, error } = await createPublicClient().from("gov_vacancies").select("id", { count: "exact", head: true }).eq("active", true);
    return error ? 0 : (count ?? 0);
  } catch {
    return 0;
  }
}
