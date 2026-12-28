import "server-only";

import { randomBytes } from "node:crypto";
import { unstable_cache } from "next/cache";
import { isProhibitedProfession } from "@/features/moderation/policy";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { ReadClient } from "@/lib/supabase/public";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database.types";
import { getSearchDictionary } from "@/features/search/dictionary";
import { normalizeText, understandQuery } from "@/features/search/understand";
import { getProfessionTrail } from "@/features/professions/queries";
import type { TrailItem } from "@/features/professions/types";
import { getProfessionImages } from "@/lib/profession-images/server";
import { getCategories } from "@/lib/reference";
import type { JobCardData } from "./components/result-cards";
import { nameFit } from "./post-intent";
import { detectIntent, professionCandidates, withoutPlaceOnly, type FindMode } from "./intent";
import { bestTypoMatch, type TypoEntry } from "./typo";
import { POPULAR_ENGINEERS, chooseManager, isEngineerNode, mentionsEngineer, mentionsManager, onlyEngineerWords, onlyManagerWords, type ManagerChoice, type ManagerNode } from "./manager-family";
import { EMPLOYER_KIND_TYPE, hasSectionFilter, type FindParams } from "./params";

export const PAGE_SIZE = 20;

function anon() {
  return createSupabaseClient<Database>(publicEnv.NEXT_PUBLIC_SUPABASE_URL, publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
}

export interface ResolvedQuery {
  mode: FindMode | null;
  nodeId: string | null;
  regionSlug: string | null;
  districtId: string | null;
  remote: boolean;
  salaryMin: number | null;
  salaryKind: "monthly" | "daily" | "hourly" | null;
  schedules: ("5_2" | "6_1" | "2_2" | "shift" | "flexible")[];
  noExperience: boolean;
  experienceMonths: number | null;
}

/**
 * Erkin matn → maqsad (ish/ishchi), aniq kasb (kasblar daraxtidan, lotin/kirill/rus nomlari va sinonimlar),
 * viloyat va tuman. AI ishlatilmaydi — natija faqat haqiqiy ma'lumotnomadan.
 */
export async function resolveFindQuery(q: string): Promise<ResolvedQuery> {
  const mode = detectIntent(q);
  const dict = await getSearchDictionary();
  const u = understandQuery(q, dict);
  // hudud nomi kasb sifatida qidirilmaydi ("Samarqandda" ≠ "Samarqand qog'ozi ustasi") — intent.ts
  const places = [u.region, ...u.districts].flatMap((p) => (p ? [p.name_uz, p.name_ru] : [])).filter((n): n is string => !!n);
  const candidates = withoutPlaceOnly(professionCandidates(q), places).slice(0, 12);
  const db = anon();
  const results = await Promise.all(candidates.map((c) => db.rpc("search_profession_nodes", { p_query: c.slice(0, 80), p_limit: 3 }).then((r) => ({ c, hits: r.data ?? [] }))));
  // gapdagi barcha so'zlar: nom ularni qanchalik qamrasa, shuncha afzal ("men oila shifokoriman" — "Oilaviy shifokor",
  // "oila" so'zi bo'yicha eng yuqori ball olgan "Oila huquqi yuristi" emas — 2026-11-17)
  // tutuq belgisisiz taqqoslash: "oqituvchiman" — "O'qituvchi" guruhining o'z nomi (ega, 2026-11-18: "Men oqituvchiman menga
  // ish kerak" — guruh o'rniga "Katta o'qituvchi" tanlanib, "Ўқитувчи" e'loni chiqmasdi)
  const bare = (s: string) => normalizeText(s).replace(/['‘’ʻʼ`´]/g, "");
  const said = [...new Set(candidates.flatMap((c) => bare(c).split(" ")))];
  let best: { id: string; score: number; from: string } | null = null;
  for (const { c, hits } of results) {
    const cn = bare(c);
    for (const h of hits) {
      // uzunroq (aniqroq) ibora va aniq moslik afzal; kasbning o'z nomi boshqa kasbning sinonimidan ustun
      // ("enaga" — "Enaga" kasbi, sinonimi "enaga" bo'lgan "Tarbiyachi yordamchisi" emas)
      const ownName = [h.name_uz, h.name_ru, h.name_en].some((n) => !!n && bare(n) === cn);
      // aynan sinonimi yozilgan (search_profession_nodes: nom yoki sinonim to'liq mos — 3 + o'xshashlik, boshqa holatlar ≤ 3)
      const exact = h.score >= 3.5;
      // guruh ("O'qituvchi": ichida aniq kasblar) — faqat nomi yoki sinonimi aynan yozilganida (qidiruv butun guruh bo'yicha);
      // aks holda sinonimi o'xshash boshqa kasb ("o'qituvchi" → Avtoinstruktor) tanlanib qolardi (ega, 2026-11-17).
      // "shifokor", "doktor", "vrach" — "Shifokorlar" guruhining sinonimlari (ega, 2026-11-23: "shifokor" tushunilmasdi,
      // "doktor" esa "Tayanch doktorant (PhD)" bo'lib ketardi)
      if ((!h.selectable && !ownName && !exact) || h.score < 2 || isProhibitedProfession(h)) continue;
      const fit = Math.max(...[h.name_uz, h.name_ru, h.name_en].filter((n): n is string => !!n).map((n) => {
        const f = nameFit(said, n, bare);
        return f.covered * 0.8 - f.extra * 0.4;
      }));
      const score = h.score + c.split(" ").length * 0.3 - h.depth * 0.01 + (ownName ? 0.5 : 0) + fit;
      if (!best || score > best.score) best = { id: h.id, score, from: c };
    }
  }
  // "menejer kerak" — 77 ta menejerdan tasodifiy biri (avval "event menejer") emas: aytilgan bo'lsa — o'sha menejer,
  // aytilmagan bo'lsa — kasbsiz (qidiruv "menejer" so'zi bo'yicha barcha e'lonlardan; e'lon berishda — "Qanday menejer?")
  const manager = await managerChoice(q, candidates);
  if (manager && (!best || manager.ids.has(best.id) || onlyManagerWords(best.from))) {
    best = manager.pick ? { id: manager.pick.id, score: 0, from: "" } : null;
  }
  // "muhandis kerak", "injinerman" (ega, 2026-12-28) — menejer kabi: aytilgan muhandis yoki kasbsiz (e'lon berishda — "Qanday muhandis?")
  const engineer = manager ? null : await engineerChoice(q, candidates);
  if (engineer && (!best || engineer.ids.has(best.id) || onlyEngineerWords(best.from))) {
    best = engineer.pick ? { id: engineer.pick.id, score: 0, from: "" } : null;
  }
  // lug'atda yo'q — imlo xatosi bo'lishi mumkin ("oshpz", "kasir"): bitta-ikkita harf farqi bilan eng yaqin kasb
  if (!best && !manager && !engineer) {
    const id = await professionByTypo(q, candidates, { groups: true });
    if (id) best = { id, score: 0, from: "" };
  }
  return {
    mode,
    nodeId: best?.id ?? null,
    regionSlug: u.region?.slug ?? null,
    districtId: u.districts.length === 1 ? u.districts[0]!.id : null,
    remote: u.remote,
    salaryMin: u.salaryMin,
    salaryKind: u.salaryKind,
    schedules: u.schedules,
    noExperience: u.noExperience,
    experienceMonths: u.experienceMonths,
  };
}

/** "Menejer" oilasi: nomida "menejer" / "менеджер" bor barcha faol tanlanadigan kasblar (kuniga bir marta yangilanadi) */
const managerFamilyCached = unstable_cache(
  async (): Promise<ManagerNode[]> => {
    const { data, error } = await anon()
      .from("profession_nodes")
      .select("id, slug, name_uz, name_ru, name_en, aliases")
      .eq("is_active", true)
      .eq("selectable", true)
      .or("name_uz.ilike.*menejer*,name_ru.ilike.*менеджер*")
      .order("name_uz")
      .limit(400);
    // xato keshlanmaydi — chaqiruvchi avvalgidek (oilasiz) davom etadi
    if (error) throw new Error(`manager_family:${error.code ?? ""}`);
    return (data ?? []).filter((n) => !isProhibitedProfession(n));
  },
  ["profession-manager-family-v1"],
  { revalidate: 86_400 },
);
export async function managerFamily(): Promise<ManagerNode[]> {
  try {
    return await managerFamilyCached();
  } catch (error) {
    console.warn("[find] manager family", error instanceof Error ? error.message : error);
    return [];
  }
}

/**
 * Gapda "menejer" ("meneger", "менеджер", "manager") bo'lsa — aniq aytilgan menejer yoki variantlar (manager-family.ts);
 * aks holda (yoki ma'lumotnoma ochilmasa) — null. `candidates` — professionCandidates (hudud so'zlarisiz).
 */
export async function managerChoice(text: string, candidates: string[]): Promise<(ManagerChoice<ManagerNode> & { ids: Set<string> }) | null> {
  if (!mentionsManager(text)) return null;
  const nodes = await managerFamily();
  if (!nodes.length) return null;
  return { ...chooseManager(nodes, candidates.filter((c) => !c.includes(" "))), ids: new Set(nodes.map((n) => n.id)) };
}

/** "Muhandis" oilasi: nomida "muhandis(i)" yoki "инженер" bor barcha faol tanlanadigan kasblar (kuniga bir marta yangilanadi) */
const engineerFamilyCached = unstable_cache(
  async (): Promise<ManagerNode[]> => {
    const { data, error } = await anon()
      .from("profession_nodes")
      .select("id, slug, name_uz, name_ru, name_en, aliases")
      .eq("is_active", true)
      .eq("selectable", true)
      .or("name_uz.ilike.*muhandis*,name_ru.ilike.*инженер*")
      .order("name_uz")
      .limit(400);
    if (error) throw new Error(`engineer_family:${error.code ?? ""}`);
    return (data ?? []).filter((n) => isEngineerNode(n) && !isProhibitedProfession(n));
  },
  ["profession-engineer-family-v1"],
  { revalidate: 86_400 },
);
export async function engineerFamily(): Promise<ManagerNode[]> {
  try {
    return await engineerFamilyCached();
  } catch (error) {
    console.warn("[find] engineer family", error instanceof Error ? error.message : error);
    return [];
  }
}

/** Gapda "muhandis" ("injener", "injiner", "enginer"…) bo'lsa — aniq aytilgan muhandis yoki variantlar; aks holda null */
export async function engineerChoice(text: string, candidates: string[]): Promise<(ManagerChoice<ManagerNode> & { ids: Set<string> }) | null> {
  if (!mentionsEngineer(text)) return null;
  const nodes = await engineerFamily();
  if (!nodes.length) return null;
  return { ...chooseManager(nodes, candidates.filter((c) => !c.includes(" ")), POPULAR_ENGINEERS), ids: new Set(nodes.map((n) => n.id)) };
}

/**
 * Imlo xatosini tuzatish uchun kasblar ro'yxati (tanlanadigan, faol, taqiqlanmagan): bitta so'zli nomlar va sinonimlar.
 * Kuniga bir marta yangilanadi (kasblar daraxti kam o'zgaradi). Xato bo'lsa — bo'sh ro'yxat (qidiruv tuzatishsiz ishlayveradi).
 * Hajmi: ~1900 kasb, ~5000 so'z — keshda bir necha yuz KB.
 */
const typoIndexCached = unstable_cache(
  async (): Promise<TypoEntry[]> => {
    const db = anon();
    const out: TypoEntry[] = [];
    const PAGE = 1000;
    for (let from = 0; from < 20_000; from += PAGE) {
      const { data, error } = await db
        .from("profession_nodes")
        .select("id, depth, name_uz, name_ru, name_en, aliases, selectable")
        .eq("is_active", true)
        .order("id")
        .range(from, from + PAGE - 1);
      // xato keshlanmaydi (bo'sh ro'yxat bir kunga qolib ketmasin) — chaqiruvchi tuzatishsiz davom etadi
      if (error) throw new Error(`typo_index:${error.code ?? ""}`);
      for (const n of data ?? []) {
        if (isProhibitedProfession(n)) continue;
        const terms = new Map<string, boolean>();
        for (const name of [n.name_uz, n.name_ru, n.name_en]) {
          const t = name ? normalizeText(name) : "";
          if (t && !t.includes(" ")) terms.set(t, false);
        }
        for (const a of n.aliases ?? []) {
          const t = normalizeText(a);
          if (t && !t.includes(" ") && !terms.has(t)) terms.set(t, true);
        }
        if (terms.size) out.push({ id: n.id, depth: n.depth, selectable: n.selectable, terms: [...terms].map(([t, alias]) => ({ t, alias })) });
      }
      if ((data?.length ?? 0) < PAGE) break;
    }
    return out;
  },
  // v2: guruhlar ham (selectable=false, faqat qidiruvda — "o'qituvchi" → "O'qituvchi" guruhi)
  ["profession-typo-index-v2"],
  { revalidate: 86_400 },
);
async function typoIndex(): Promise<TypoEntry[]> {
  try {
    return await typoIndexCached();
  } catch (error) {
    console.warn("[find] typo index", error instanceof Error ? error.message : error);
    return [];
  }
}

/**
 * Imlo xatosi bilan yozilgan kasb ("oshpz", "santexnk") → eng yaqin tanlanadigan kasb ID'si yoki null.
 * Faqat yozilgan butun so'zlar: qo'shimchasi kesilgan bo'lak ("korzinkaga" → "korzinka") boshqa kasbga o'xshab qolmasin.
 * Qidiruv va e'lon yozish (ish izlovchi suhbati, "AI bilan oson joylash") uchun umumiy.
 */
export async function professionByTypo(text: string, candidates: string[] = professionCandidates(text), opts: { groups?: boolean } = {}): Promise<string | null> {
  const typed = new Set(normalizeText(text).split(" "));
  const words = candidates.map((c) => normalizeText(c)).filter((c) => !c.includes(" ") && typed.has(c));
  if (!words.length) return null;
  return bestTypoMatch(words, await typoIndex(), opts)?.id ?? null;
}

export interface NodeInfo {
  id: string;
  trail: TrailItem[];
  categorySlug: string | null;
  categoryIcon: string | null;
}

/** Umumiy "Kunlik ish (mardikor)" tuguni: "kunlik ish" deb yozilganda kasb emas, haq turi deb tushuniladi */
const DAY_LABOR_SLUG = "other-day-labor";
const dayLabor = new Map<string, boolean>();
export async function isDayLaborNode(nodeId: string): Promise<boolean> {
  const hit = dayLabor.get(nodeId);
  if (hit !== undefined) return hit;
  const { data } = await anon().from("profession_nodes").select("slug").eq("id", nodeId).maybeSingle();
  const value = data?.slug === DAY_LABOR_SLUG;
  if (dayLabor.size > 2000) dayLabor.clear();
  dayLabor.set(nodeId, value);
  return value;
}

/** Kasb tuguni. null — bunday tugun yo'q; texnik xato — istisno (xato sahifasi "Qayta urinish" bilan, URL saqlanadi) */
export async function getNodeInfo(nodeId: string): Promise<NodeInfo | null> {
  const db = anon();
  const [trail, { data: node, error }] = await Promise.all([getProfessionTrail(nodeId), db.from("profession_nodes").select("id, categories(slug, icon)").eq("id", nodeId).maybeSingle()]);
  if (error) throw new Error(`node_lookup_failed:${error.code ?? ""}`);
  if (node && !trail.length) throw new Error("node_trail_failed");
  if (!node) return null;
  const cat = node.categories as { slug: string; icon: string | null } | null;
  return { id: nodeId, trail, categorySlug: cat?.slug ?? null, categoryIcon: cat?.icon ?? null };
}

/** Kasbning nomlari va sinonimlari (bo'sh natijada e'lon nomlaridan qidirish uchun — quick-core) */
export async function getNodeTerms(nodeId: string): Promise<string[]> {
  const { data } = await anon().from("profession_nodes").select("name_uz, name_ru, name_en, aliases").eq("id", nodeId).maybeSingle();
  if (!data) return [];
  return [data.name_uz, data.name_ru, data.name_en, ...(data.aliases ?? [])].filter((x): x is string => !!x);
}

type JobRow = Database["public"]["Functions"]["simple_search_vacancies"]["Returns"][number];
type WorkerStatus = Database["public"]["Enums"]["worker_status"];
type WorkerRow = Database["public"]["Functions"]["simple_search_workers"]["Returns"][number] & { status?: WorkerStatus | null };

export interface FindResults<T> {
  items: T[];
  total: number;
  images: Record<string, string>;
  /** haqiqiy ish joyi suratlari (vakansiya id → yo'l) */
  photos?: Record<string, string>;
}

/**
 * Qidiruv natijasi: muvaffaqiyat (0 ta ham bo'lishi mumkin) yoki texnik xato — ular aralashmaydi.
 * Xato "natija yo'q" deb ko'rsatilmaydi va bo'sh qidiruv statistikasiga yozilmaydi; errorId — logdagi yozuvni topish uchun.
 */
export type FindOutcome<T> = ({ ok: true } & FindResults<T>) | { ok: false; errorId: string };

function searchFailure(scope: "jobs" | "workers", error: { code?: string; message: string }): { ok: false; errorId: string } {
  const errorId = randomBytes(4).toString("hex");
  // shaxsiy ma'lumotsiz: so'rov matni yozilmaydi
  console.error(JSON.stringify({ find_error: scope, id: errorId, code: error.code ?? null, message: error.message.slice(0, 160) }));
  return { ok: false, errorId };
}

interface Place {
  regionId: string | null;
  districtId: string | null;
  remote: boolean;
}

/**
 * `limit` — sahifa hajmi (standart PAGE_SIZE; qidiruv boshidagi "Yangi e'lonlar" — bir nechta).
 * `db` — berilsa shu mijoz (unstable_cache ichida cookies() chaqirib bo'lmaydi; natija anon uchun ham bir xil — funksiya SECURITY DEFINER).
 */
export async function findJobs(params: FindParams, place: Place, limit = PAGE_SIZE, db?: ReadClient): Promise<FindOutcome<JobRow>> {
  const supabase = db ?? (await createClient());
  const args = {
    p_profession_node_id: params.p ?? undefined,
    p_region_id: place.regionId ?? undefined,
    p_district_id: place.districtId ?? undefined,
    p_remote: place.remote,
    p_salary_min: params.salary ?? undefined,
    p_schedule: params.schedule ?? undefined,
    p_no_experience: params.noexp,
    p_limit: limit,
    p_offset: (params.page - 1) * limit,
  };
  // bo'lim filtrlari (ish beruvchi turi, TOP, ommaviy) — faqat 0066 funksiyasida; u yo'q bo'lsa — xato (filtrsiz natija "filtrlangan" deb ko'rsatilmaydi)
  if (hasSectionFilter(params)) {
    const { data, error } = await supabase.rpc("simple_search_vacancies_v3", {
      ...args,
      p_salary_type: params.pay === "daily" ? "daily" : undefined,
      p_employer_type: params.etype ? EMPLOYER_KIND_TYPE[params.etype] : undefined,
      p_featured: params.top,
      p_mass: params.mass,
    });
    if (error) return searchFailure("jobs", error);
    return withMedia(supabase, data ?? [], false);
  }
  let { data, error } = params.pay === "daily" ? await supabase.rpc("simple_search_vacancies_v2", { ...args, p_salary_type: "daily" }) : await supabase.rpc("simple_search_vacancies", args);
  let pageOnly = false;
  if (error && params.pay === "daily" && (error.code === "PGRST202" || error.code === "42883")) {
    // 0060 hali qo'llanmagan: shu sahifadagi natijalardan kunliklari (umumiy son — taxminiy)
    ({ data, error } = await supabase.rpc("simple_search_vacancies", args));
    data = (data ?? []).filter((r) => r.salary_type === "daily");
    pageOnly = true;
  }
  if (error) return searchFailure("jobs", error);
  return withMedia(supabase, data ?? [], pageOnly);
}

/** Kasb rasmlari va ish joyi suratlari; `pageOnly` — umumiy son noma'lum (faqat shu sahifadagilar) */
async function withMedia(supabase: ReadClient, items: JobRow[], pageOnly: boolean): Promise<FindOutcome<JobRow>> {
  const [images, photoRows] = await Promise.all([
    getProfessionImages(items.map((r) => r.profession_node_id)),
    items.length ? supabase.from("vacancies").select("id, photo_path").in("id", items.map((r) => r.id)).not("photo_path", "is", null) : Promise.resolve({ data: [] }),
  ]);
  const photos = Object.fromEntries((photoRows.data ?? []).filter((r) => r.photo_path).map((r) => [r.id, r.photo_path as string]));
  return { ok: true, items, total: pageOnly ? items.length : Number(items[0]?.total_count ?? 0), images, photos };
}

/**
 * Matn bo'yicha qidiruv (kasbga aylanmagan so'rov: kompaniya nomi, erkin lavozim — S1): sarlavha, tavsif (to'liq matn indeksi)
 * va kompaniya nomi bo'yicha, xuddi shu hudud va filtrlar bilan. Natija oddiy qidiruv kartasi shaklida.
 * Telefon bu yo'lda qaytarilmaydi (ko'rsatish qoidasi faqat asosiy qidiruvda) — kartada "Ariza yuborish".
 */
export async function findJobsByText(params: FindParams, place: Place, limit = PAGE_SIZE): Promise<FindOutcome<JobCardData>> {
  const q = params.q.trim();
  if (q.length < 2) return { ok: true, items: [], total: 0, images: {}, photos: {} };
  return searchV2Cards(params, place, limit, { p_query: q, p_sort: "relevant" });
}

/**
 * Butun soha bo'yicha (families.ts: "kuryer", "IT", "call-markaz"): shu kategoriyadagi hamma faol vakansiyalar, eng yangisi
 * birinchi (TOP — har doimgidek tepada). Hudud va filtrlar oddiy qidiruvdagidek.
 */
export async function findJobsInCategory(params: FindParams, place: Place, categoryId: string, limit = PAGE_SIZE): Promise<FindOutcome<JobCardData>> {
  return searchV2Cards(params, place, limit, { p_category_id: categoryId, p_sort: "newest" });
}

async function searchV2Cards(params: FindParams, place: Place, limit: number, by: { p_query?: string; p_category_id?: string; p_sort: "relevant" | "newest" }): Promise<FindOutcome<JobCardData>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_vacancies_v2", {
    ...by,
    p_region_id: place.remote ? undefined : (place.regionId ?? undefined),
    p_district_ids: !place.remote && place.districtId ? [place.districtId] : undefined,
    p_is_remote: place.remote ? true : undefined,
    p_salary_min: params.salary ?? undefined,
    p_schedules: params.schedule ? [params.schedule] : undefined,
    p_no_experience: params.noexp,
    p_limit: limit,
    p_offset: (params.page - 1) * limit,
  });
  if (error) return searchFailure("jobs", error);
  const icons = new Map((await getCategories()).map((c) => [c.id, c.icon]));
  // "Kunlik ishlar" filtri bu funksiyada yo'q — shu sahifadagilardan (umumiy son — taxminiy)
  const rows = (data ?? []).filter((r) => params.pay !== "daily" || r.salary_type === "daily");
  const items: JobCardData[] = rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    employer_name: r.company_name,
    employer_verified: !!r.company_verified,
    profession_node_id: null,
    profession_name_uz: null,
    profession_name_ru: null,
    profession_name_en: null,
    category_slug: r.category_slug,
    category_icon: icons.get(r.category_id) ?? null,
    region_name_uz: r.region_name_uz,
    region_name_ru: r.region_name_ru,
    region_name_en: null,
    region_name_oz: null,
    district_name_uz: r.district_name_uz,
    district_name_ru: r.district_name_ru,
    district_name_en: null,
    district_name_oz: null,
    region_wide: !!r.region_id && !r.district_id,
    is_remote: r.is_remote,
    salary_from: r.salary_from,
    salary_to: r.salary_to,
    salary_type: r.salary_type,
    salary_negotiable: r.salary_negotiable,
    schedule: r.schedule,
    experience_min_months: r.experience_min_months,
    summary: null,
    phone: null,
    published_at: r.published_at,
    is_featured: r.is_featured,
  }));
  const photoRows = items.length ? await supabase.from("vacancies").select("id, photo_path").in("id", items.map((r) => r.id)).not("photo_path", "is", null) : { data: [] };
  const photos = Object.fromEntries((photoRows.data ?? []).filter((r) => r.photo_path).map((r) => [r.id, r.photo_path as string]));
  return { ok: true, items, total: params.pay === "daily" ? items.length : Number(data?.[0]?.total_count ?? 0), images: {}, photos };
}

export async function findWorkers(params: FindParams, place: Place, limit = PAGE_SIZE, db?: ReadClient): Promise<FindOutcome<WorkerRow>> {
  const supabase = db ?? (await createClient());
  const args = {
    p_profession_node_id: params.p ?? undefined,
    p_region_id: place.regionId ?? undefined,
    p_district_id: place.districtId ?? undefined,
    p_remote: place.remote,
    p_experienced: params.exp,
    p_limit: limit,
    p_offset: (params.page - 1) * limit,
  };
  // "Kunlik ishchilar" (kunlik to'lov istagi yoki bugun/ertaga tayyor) — 0066 funksiyasi; yo'q bo'lsa — xato
  const { data, error } = params.pay === "daily" ? await supabase.rpc("simple_search_workers_v2", { ...args, p_daily: true }) : await supabase.rpc("simple_search_workers", args);
  if (error) return searchFailure("workers", error);
  const rows = data ?? [];
  const [images, statuses] = await Promise.all([getProfessionImages(rows.map((r) => r.profession_node_id)), workerStatuses(rows.map((r) => r.id))]);
  const items = rows.map((r) => ({ ...r, status: statuses.get(r.id) ?? null }));
  return { ok: true, items, total: Number(rows[0]?.total_count ?? 0), images };
}

/**
 * Ro'yxatdagi ishchilar holati — kartada qizil "Hozir ish qidirmoqda" (faqat `active`). worker_profiles faqat kirganlarga
 * o'qiladi (RLS), mehmon ham ko'rishi uchun server kaliti bilan — faqat qidiruv qaytargan (ochiq) e'lonlar, faqat holat.
 */
export async function workerStatuses(ids: string[]): Promise<Map<string, WorkerStatus>> {
  const out = new Map<string, WorkerStatus>();
  if (!ids.length || !process.env.SUPABASE_SERVICE_ROLE_KEY) return out;
  try {
    const { data } = await createAdminClient().from("worker_profiles").select("id, status").in("id", ids).eq("is_public", true);
    for (const r of data ?? []) out.set(r.id, r.status);
  } catch {
    /* holatsiz ham ro'yxat ishlaydi */
  }
  return out;
}

export type { JobRow, WorkerRow };

/** /search natijasini qayd etish (statistika: eng ko'p qidirilgan kasblar, hududlar talabi, bo'sh natijalar) */
export async function logFindSearch(input: { scope: "jobs" | "workers"; query: string; understood: Record<string, Json | undefined>; results: number; profileId: string | null }): Promise<void> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  const query = input.query.replace(/\s+/g, " ").trim().slice(0, 200);
  if (!query) return;
  try {
    const understood = Object.fromEntries(Object.entries(input.understood).filter(([, v]) => v !== null && v !== undefined && v !== false)) as { [key: string]: Json };
    await createAdminClient()
      .from("search_logs")
      .insert({ scope: input.scope, query, query_norm: normalizeText(query).slice(0, 200) || query, understood, results_count: Math.max(0, input.results), profile_id: input.profileId });
  } catch (error) {
    console.warn("[find] log", error instanceof Error ? error.message : error);
  }
}
