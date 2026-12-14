import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { SessionContext } from "@/features/auth/session";
import type { Enums } from "@/types/database.types";
import { toListingStateInfo, type ListingStateInfo } from "@/features/post/types";

export type WorkerListingStatus = "listed" | "payment_required" | "stopped";

export interface MyWorkerListing {
  id: string;
  headline: string | null;
  professionNodeId: string | null;
  regionSlug: string | null;
  regionName: { name_uz: string; name_ru: string; name_en: string | null; name_oz: string | null } | null;
  districtId: string | null;
  districtName: { name_uz: string; name_ru: string; name_oz: string | null } | null;
  status: WorkerListingStatus;
  listedUntil: string | null;
  /** haqiqiy holat (moderatsiya, to'lov) — my_listing_state */
  moderation: ListingStateInfo;
  /** e'londa hech bir raqam ko'rinmaydi (eski e'lon: raqam yozilmagan, hisob raqami yashirin) — egasiga eslatma */
  phoneHidden: boolean;
  /** 0086: shaxsning asosiy e'loni (birinchisi) — tahrirlash /post/worker, qolganlari — /post/worker?listing=<id> */
  primary: boolean;
  /** 0108: egasi to'xtatgan («To'xtatilgan» yorlig'i, qayta faollashtirsa bo'ladi) */
  paused: boolean;
  /** e'lon oxirigacha to'ldirilgan; yo'q — «Qoralama» */
  completed: boolean;
  /** ko'rishlar soni */
  views: number;
  /** murojaatlar: raqamini ochganlar + ish takliflari (null — hisoblab bo'lmadi) */
  contacts: number | null;
}

export interface MyVacancy {
  id: string;
  slug: string;
  title: string;
  status: Enums<"vacancy_status">;
  expiresAt: string | null;
  professionNodeId: string | null;
  regionSlug: string | null;
  regionName: { name_uz: string; name_ru: string; name_en: string | null; name_oz: string | null } | null;
  districtId: string | null;
  isRemote: boolean;
  moderation: ListingStateInfo;
  /** kelgan arizalar (qaytarib olinganlarsiz) va hali ko'rilmaganlari */
  applications: { total: number; fresh: number };
  /** e'londagi raqam yashirilgan (eski "ko'rsatilmasin" tanlovi) — egasiga eslatma */
  phoneHidden: boolean;
  /** ko'rishlar soni */
  views: number;
  /** murojaatlar: raqamini ochganlar + arizalar (null — hisoblab bo'lmadi) */
  contacts: number | null;
}

/** Kabinet: foydalanuvchining o'z e'lonlari (ishchi e'loni + ish e'lonlari) */
/**
 * Bosh sahifadagi "E'lonlarim" qatori uchun son: o'zi haqidagi e'lon (bo'lsa), vakansiyalar va usta e'lonlari — barcha
 * holatlarda (sahifada nima ko'rinsa, shu). Faqat son so'raladi (head). Xatoda — null (son ko'rsatilmaydi).
 */
export async function countMyListings(session: SessionContext): Promise<number | null> {
  const supabase = await createClient();
  const [vac, masters] = await Promise.all([
    supabase.from("vacancies").select("id", { count: "exact", head: true }).eq("owner_profile_id", session.userId).is("deleted_at", null),
    supabase.from("master_listings").select("id", { count: "exact", head: true }).eq("owner_profile_id", session.userId).is("deleted_at", null),
  ]);
  if (vac.error || masters.error) {
    console.error("[cabinet] listing count", vac.error?.message ?? masters.error?.message);
    return null;
  }
  // 0086: ishchi e'lonlari ham bir nechta bo'lishi mumkin
  const workers = session.workerId
    ? await supabase.from("worker_profiles").select("id", { count: "exact", head: true }).eq("profile_id", session.userId).not("onboarding_completed_at", "is", null).is("deleted_at", null)
    : { count: 0, error: null };
  if (workers.error) return null;
  return (workers.count ?? 0) + (vac.count ?? 0) + (masters.count ?? 0);
}

export async function getMyListings(
  session: SessionContext,
  /** vacancies: false — faqat o'zi haqidagi e'lon (ish beruvchi "E'lonlarim"ida vakansiyalar o'z ro'yxatida) */
  opts: { vacancies?: boolean } = {},
): Promise<{ workers: MyWorkerListing[]; vacancies: MyVacancy[]; paid: boolean; workerPaid: boolean }> {
  const supabase = await createClient();
  const withVacancies = opts.vacancies !== false;
  const [workerRes, vacRes, paidRes, statesRes, workerPaidRes] = await Promise.all([
    // 0086 (ega, 2026-11-20: "10 ta, 100 ta e'lon joylasin"): barcha o'z ishchi e'lonlari — asosiysi birinchi
    session.workerId
      ? supabase
          .from("worker_profiles")
          .select("id, is_primary, headline, custom_profession, profession_node_id, district_id, is_public, status, listed_until, paused_at, onboarding_completed_at, views_count, regions!worker_profiles_region_id_fkey(slug, name_uz, name_ru, name_en, name_oz), districts!worker_profiles_district_id_fkey(name_uz, name_ru, name_oz)")
          .eq("profile_id", session.userId)
          .is("deleted_at", null)
          // to'ldirilgan e'lonlar va kasbi tanlangan, lekin oxirigacha yetmaganlari (qoralama)
          .or("onboarding_completed_at.not.is.null,profession_node_id.not.is.null,custom_profession.not.is.null")
          .order("is_primary", { ascending: false })
          .order("created_at", { ascending: true })
          .limit(100)
      : Promise.resolve({ data: [], error: null }),
    withVacancies
      ? supabase
          .from("vacancies")
          .select("id, slug, title, status, expires_at, profession_node_id, district_id, is_remote, views_count, regions!vacancies_region_id_fkey(slug, name_uz, name_ru, name_en, name_oz)")
          .eq("owner_profile_id", session.userId)
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(100)
      : Promise.resolve({ data: [], error: null }),
    supabase.rpc("listings_paid"),
    supabase.rpc("my_listing_states"),
    // 0094: ishchi e'loni alohida (sukut — bepul); migratsiya hali yo'q bo'lsa — avvalgidek listings_paid
    supabase.rpc("worker_listings_paid"),
  ]);
  const states = new Map((statesRes.data ?? []).map((r) => [`${r.entity}:${r.id}`, toListingStateInfo(r.info)]));
  // arizalar soni — ish beruvchining asosiy keyingi amali (RLS: faqat o'z vakansiyalarining arizalari)
  const vacancyIds = (vacRes.data ?? []).map((v) => v.id);
  const workerIds = (workerRes.data ?? []).map((w) => w.id);
  // Ega (2026-11-20): "telefon nomerlar 100% ko'rinsin" — raqami ko'rinmaydigan eski e'lonlar egasiga eslatiladi
  // (yangi e'londa raqam majburiy va doim ko'rinadi). RLS: faqat o'z e'lonlarining raqam qatorlari.
  const [appsRes, contactsRes, listingPhoneRes, ownContactRes, revealsRes, offersRes] = await Promise.all([
    vacancyIds.length
      ? supabase.from("applications").select("vacancy_id, status").in("vacancy_id", vacancyIds).neq("status", "withdrawn")
      : Promise.resolve({ data: [], error: null }),
    vacancyIds.length ? supabase.from("vacancy_contacts").select("vacancy_id, phone, show_phone").in("vacancy_id", vacancyIds) : Promise.resolve({ data: [], error: null }),
    workerIds.length ? supabase.from("worker_listing_phones").select("worker_id").in("worker_id", workerIds) : Promise.resolve({ data: [], error: null }),
    workerIds.length ? supabase.from("profile_contacts").select("phone, phone_visibility").eq("profile_id", session.userId).maybeSingle() : Promise.resolve({ data: null, error: null }),
    // 0108: murojaatlar — e'lon raqamini ochganlar soni (kim ochgani emas)
    vacancyIds.length || workerIds.length ? supabase.rpc("my_listing_contacts") : Promise.resolve({ data: [], error: null }),
    workerIds.length ? supabase.from("job_offers").select("worker_id").in("worker_id", workerIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (revealsRes.error) console.error("[cabinet] contacts", revealsRes.error.message);
  const reveals = revealsRes.error ? null : new Map((revealsRes.data ?? []).map((r) => [`${r.kind}:${r.id}`, r.contacts]));
  const offers = new Map<string, number>();
  for (const o of offersRes.data ?? []) offers.set(o.worker_id, (offers.get(o.worker_id) ?? 0) + 1);
  const hiddenVacancyPhones = new Set((contactsRes.data ?? []).filter((c) => !c.show_phone || !c.phone).map((c) => c.vacancy_id));
  if (appsRes.error) console.error("[cabinet] applications", appsRes.error.message);
  const apps = new Map<string, { total: number; fresh: number }>();
  for (const a of appsRes.data ?? []) {
    const c = apps.get(a.vacancy_id) ?? { total: 0, fresh: 0 };
    c.total += 1;
    if (a.status === "sent") c.fresh += 1;
    apps.set(a.vacancy_id, c);
  }
  if (workerRes.error) console.error("[cabinet] worker", workerRes.error.message);
  if (vacRes.error) console.error("[cabinet] vacancies", vacRes.error.message);
  const paid = paidRes.data !== false;
  const workerPaid = workerPaidRes.error ? paid : workerPaidRes.data === true;
  const withPhone = new Set((listingPhoneRes.data ?? []).map((r) => r.worker_id));
  const accountPhonePublic = !!(ownContactRes.data?.phone && ownContactRes.data.phone_visibility === "everyone");
  const workers: MyWorkerListing[] = (workerRes.data ?? []).map((w) => {
    const listed = w.is_public && w.status !== "not_looking" && (!workerPaid || (!!w.listed_until && new Date(w.listed_until) > new Date()));
    const region = w.regions as MyWorkerListing["regionName"] & { slug: string } | null;
    return {
      id: w.id,
      headline: w.headline ?? w.custom_profession,
      professionNodeId: w.profession_node_id,
      regionSlug: region?.slug ?? null,
      regionName: region,
      districtId: w.district_id,
      districtName: w.districts as MyWorkerListing["districtName"],
      status: listed ? "listed" : w.status === "not_looking" ? "stopped" : workerPaid ? "payment_required" : "stopped",
      listedUntil: w.listed_until,
      moderation: states.get(`worker:${w.id}`) ?? toListingStateInfo({ state: listed ? "listed" : "saved" }),
      // so'rov xatosida eslatma ko'rsatilmaydi (yolg'on ogohlantirish bo'lmasin)
      phoneHidden: !listingPhoneRes.error && !ownContactRes.error && !withPhone.has(w.id) && !accountPhonePublic,
      primary: w.is_primary,
      paused: !!w.paused_at && !listed,
      completed: !!w.onboarding_completed_at,
      views: w.views_count ?? 0,
      contacts: reveals ? (reveals.get(`worker:${w.id}`) ?? 0) + (offers.get(w.id) ?? 0) : null,
    };
  });
  const vacancies: MyVacancy[] = (vacRes.data ?? []).map((v) => {
    const region = v.regions as MyVacancy["regionName"] & { slug: string } | null;
    return {
      id: v.id,
      slug: v.slug,
      title: v.title,
      status: v.status,
      expiresAt: v.expires_at,
      professionNodeId: v.profession_node_id,
      regionSlug: region?.slug ?? null,
      regionName: region,
      districtId: v.district_id,
      isRemote: v.is_remote,
      moderation: states.get(`vacancy:${v.id}`) ?? toListingStateInfo({ state: v.status === "active" ? "active" : "saved" }),
      applications: apps.get(v.id) ?? { total: 0, fresh: 0 },
      phoneHidden: hiddenVacancyPhones.has(v.id),
      views: v.views_count ?? 0,
      contacts: reveals ? (reveals.get(`vacancy:${v.id}`) ?? 0) + (apps.get(v.id)?.total ?? 0) : null,
    };
  });
  return { workers, vacancies, paid, workerPaid };
}

/**
 * 0104 · «Hali ish qidiryapsizmi?»: savol berilgan, lekin hali javob yo'q — «E'lonlarim»da karta chiqadi.
 * Jadval hali yo'q bazada (migratsiyadan oldin) — karta chiqmaydi.
 */
export async function getStillLookingAsked(userId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("worker_looking_checks").select("asked_at, answered_at").eq("profile_id", userId).maybeSingle();
  if (error || !data?.asked_at) return false;
  return !data.answered_at || new Date(data.answered_at) < new Date(data.asked_at);
}
