import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createPublicClient } from "@/lib/supabase/public";
import type { SessionContext } from "@/features/auth/session";
import { getProfessionTrail } from "@/features/professions/queries";
import type { PickedProfession } from "@/features/professions/types";
import { levelToExperience, toSimpleEmployerType, type PostViewer, type VacancyDraft, type WorkerDraft, type VacancyExperience } from "./types";

async function picked(nodeId: string | null, categoryId: string | null): Promise<PickedProfession | null> {
  if (!nodeId || !categoryId) return null;
  const trail = await getProfessionTrail(nodeId);
  return trail.length ? { id: nodeId, categoryId, trail } : null;
}

export async function getPostViewer(session: SessionContext | null): Promise<PostViewer> {
  if (!session) return { loggedIn: false, userId: null, avatarUrl: null, phone: null, phoneVerified: false, firstName: "", lastName: "" };
  const supabase = await createClient();
  const { data } = await supabase.from("profile_contacts").select("phone, phone_verified_at").eq("profile_id", session.userId).maybeSingle();
  return {
    loggedIn: true,
    userId: session.userId,
    avatarUrl: session.profile.avatar_url ?? null,
    phone: data?.phone ?? null,
    phoneVerified: !!data?.phone_verified_at,
    firstName: session.profile.first_name ?? "",
    lastName: session.profile.last_name ?? "",
  };
}

/**
 * Mavjud ishchi e'loni (bo'lsa) — formani oldindan to'ldirish uchun.
 * 0086: `listingId` — o'z e'lonlaridan biri (begonaniki — null: sahifa topilmadi); `newListing` — yangi e'lon, bo'sh forma
 * (faqat ism; raqam qo'lda yoziladi). Ikkalasi ham yo'q — asosiy e'lon (avvalgidek).
 */
export async function getWorkerPrefill(
  session: SessionContext | null,
  opts: { listingId?: string | null; newListing?: boolean } = {},
): Promise<{ draft: Partial<WorkerDraft>; existing: boolean } | null> {
  if (!session) return opts.listingId ? null : { draft: {}, existing: false };
  const base: Partial<WorkerDraft> = { firstName: session.profile.first_name ?? "", lastName: session.profile.last_name ?? "" };
  if (opts.newListing) return { draft: base, existing: false };
  const workerId = opts.listingId ?? session.workerId;
  if (!workerId) return { draft: base, existing: false };
  const supabase = await createClient();
  const [{ data: w }, { data: pref }, { data: listingPhone }] = await Promise.all([
    supabase
      .from("worker_profiles")
      .select("profile_id, profession_node_id, custom_profession, category_id, region_id, district_id, about, experience_level, remote_preference, onboarding_completed_at, deleted_at")
      .eq("id", workerId)
      .maybeSingle(),
    supabase.from("worker_preferences").select("salary_expected, schedules").eq("worker_id", workerId).maybeSingle(),
    // e'londagi raqam (0081, avval qo'lda yozilgan) — tahrirlashda shu; yo'q bo'lsa — qo'lda yoziladi
    supabase.from("worker_listing_phones").select("phone").eq("worker_id", workerId).maybeSingle(),
  ]);
  if (opts.listingId && w?.profile_id !== session.userId) return null;
  if (!w) return { draft: base, existing: false };
  // 0108: o'chirilgan e'lon — yangidek bo'sh shakl (eski ma'lumot qaytib chiqmasin); saqlansa e'lon yana ro'yxatga qaytadi
  if (w.deleted_at) return { draft: base, existing: false };
  const profession = await picked(w.profession_node_id, w.category_id);
  const schedule = pref?.schedules?.[0];
  return {
    existing: !!w.onboarding_completed_at,
    draft: {
      ...base,
      profession,
      // katalogda yo'q kasb (batafsil profil yoki "Kasbim topilmadi") — tahrirlashda yo'qolmaydi
      custom: !profession && w.custom_profession && w.category_id ? { text: w.custom_profession, categoryId: w.category_id } : null,
      place: { regionId: w.region_id, districtId: w.district_id, districtChosen: !!w.region_id, remote: false },
      remoteOk: w.remote_preference === "yes" || w.remote_preference === "any",
      about: w.about ?? "",
      experience: w.onboarding_completed_at ? levelToExperience(w.experience_level) : null,
      salary: pref?.salary_expected ? String(pref.salary_expected) : "",
      schedule: schedule && schedule !== "negotiable" ? schedule : "",
      ...(listingPhone?.phone ? { phone: listingPhone.phone } : {}),
      showPhone: true,
    },
  };
}

/** Ish beruvchi sifatida avval kiritilgan ma'lumotlar (nom, tur, telefon) */
export async function getEmployerDefaults(session: SessionContext | null): Promise<Partial<VacancyDraft>> {
  if (!session) return {};
  const supabase = await createClient();
  const { data: ep } = await supabase.from("employer_profiles").select("employer_type, display_name, company_id, companies(name)").eq("profile_id", session.userId).maybeSingle();
  const company = ep?.companies as { name: string } | null | undefined;
  const type = toSimpleEmployerType(ep?.employer_type);
  return {
    employerType: type,
    orgName: (type === "person" ? ep?.display_name : company?.name ?? ep?.display_name) ?? "",
    // 2026-11-18 (ega): e'londagi raqam qo'lda yoziladi — hisob/kompaniya raqami oldindan qo'yilmaydi
  };
}

/** Tahrirlash uchun vakansiya (faqat tahrirlash huquqi bor foydalanuvchiga) */
export async function getVacancyPrefill(session: SessionContext, vacancyId: string): Promise<Partial<VacancyDraft> | null> {
  const supabase = await createClient();
  const { data: canEdit } = await supabase.rpc("can_edit_vacancy", { p_vacancy_id: vacancyId });
  if (!canEdit) return null;
  const [{ data: v }, { data: contact }, defaults] = await Promise.all([
    supabase
      .from("vacancies")
      .select("id, title, profession_node_id, custom_profession, category_id, region_id, district_id, is_remote, description, salary_from, salary_to, salary_negotiable, salary_type, schedule, experience_min_months, status, client_ref, photo_path, gender, age_min, age_max, work_time_from, work_time_to")
      .eq("id", vacancyId)
      .maybeSingle(),
    supabase.from("vacancy_contacts").select("phone, show_phone").eq("vacancy_id", vacancyId).maybeSingle(),
    getEmployerDefaults(session),
  ]);
  if (!v || v.status === "hidden") return null;
  const profession = await picked(v.profession_node_id, v.category_id);
  const exp: VacancyExperience = v.experience_min_months >= 36 ? 36 : v.experience_min_months >= 12 ? 12 : 0;
  return {
    ...defaults,
    editId: v.id,
    clientRef: v.client_ref ?? crypto.randomUUID(),
    profession,
    custom: !profession && v.custom_profession && v.category_id ? { text: v.custom_profession, categoryId: v.category_id } : null,
    title: (profession && profession.trail.at(-1)?.name_uz === v.title) || (!profession && v.custom_profession === v.title) ? "" : v.title,
    // maosh davri qisqa formada o'zgartirilmaydi — to'g'ri ko'rsatiladi (kunlik raqam oylik deb ko'rinmasin)
    salaryType: v.salary_type === "negotiable" ? "monthly" : v.salary_type,
    place: { regionId: v.region_id, districtId: v.district_id, districtChosen: v.is_remote || !!v.region_id, remote: v.is_remote },
    description: v.description ?? "",
    photoPath: v.photo_path ?? null,
    negotiable: v.salary_negotiable,
    salaryFrom: v.salary_from ? String(v.salary_from) : "",
    salaryTo: v.salary_to ? String(v.salary_to) : "",
    schedule: v.schedule !== "negotiable" ? v.schedule : "",
    experienceMonths: exp,
    // jinsi, yosh chegarasi, ish vaqti (ega, 2026-11-24) — tahrirda o'z qiymati (bo'sh — "farqi yo'q" / "kelishiladi")
    gender: v.gender ?? "any",
    age: { min: v.age_min, max: v.age_max },
    hours: v.work_time_from && v.work_time_to ? { from: v.work_time_from.slice(0, 5), to: v.work_time_to.slice(0, 5) } : null,
    // tahrirlash: shu e'lonning o'z raqami (avval qo'lda yozilgan); bo'lmasa — bo'sh, qo'lda yoziladi
    ...(contact?.phone ? { phone: contact.phone } : {}),
    showPhone: true,
  };
}

/** E'lon muddati (kun) — natija ekranidagi matn uchun */
export async function getListingDays(): Promise<{ worker: number; vacancy: number }> {
  const supabase = await createClient();
  const { data } = await supabase.from("app_settings").select("key, value").in("key", ["listing_days", "vacancy_lifetime_days"]);
  const get = (k: string, d: number) => Number(data?.find((r) => r.key === k)?.value ?? d) || d;
  return { worker: get("listing_days", 10), vacancy: get("vacancy_lifetime_days", 30) };
}

export interface SimpleListingFeatures {
  customProfession: boolean;
  /** 0058: yopiq karantin bucket (vacancy-uploads) mavjud */
  photoQuarantine: boolean;
  /** 0060: oddiy e'londa kunlik haq va "Kunlik ishlar" qidiruvi */
  dailyJobs: boolean;
  /** 0064: profilsiz tezkor ariza (ish beruvchi arizachini ko'radi) */
  quickApply: boolean;
}
const NO_FEATURES: SimpleListingFeatures = { customProfession: false, photoQuarantine: false, dailyJobs: false, quickApply: false };
let featuresCache: { at: number; value: SimpleListingFeatures } | null = null;
/**
 * Bazadagi sodda e'lon imkoniyatlari (0057+): eski bazada "Kasbim topilmadi" ko'rsatilmaydi (saqlab bo'lmaydigan yo'l yo'q),
 * 0058 bo'lmasa rasm eski (ommaviy) bucket'ga yuklanadi va baribir serverda tekshiriladi.
 * Natija 10 daqiqa server xotirasida (har so'rovda qo'shimcha chaqiruv bo'lmasin); xato bo'lsa keshlanmaydi.
 */
export async function getSimpleListingFeatures(): Promise<SimpleListingFeatures> {
  if (featuresCache && Date.now() - featuresCache.at < 10 * 60_000) return featuresCache.value;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("simple_listing_features");
  if (error) {
    const missing = error.code === "PGRST202" || error.code === "42883";
    if (missing) featuresCache = { at: Date.now(), value: NO_FEATURES };
    return NO_FEATURES;
  }
  const flags = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
  const value = {
    customProfession: flags.custom_profession === true,
    photoQuarantine: flags.photo_quarantine === true,
    dailyJobs: flags.daily_jobs === true,
    quickApply: flags.quick_apply === true,
  };
  featuresCache = { at: Date.now(), value };
  return value;
}

/** "AI bilan oson joylash": kasb savolidagi tez variantlar — eng ko'p so'raladigan oddiy kasblar (nomlari bazadan, ID o'ylab topilmaydi) */
const QUICK_PROFESSIONS = ["Sotuvchi", "Oshpaz", "Haydovchi", "Farrosh", "Ofitsiant", "Kassir", "Quruvchi", "Omborchi"];

export async function getQuickProfessions(): Promise<{ id: string; name_uz: string; name_ru: string; name_en: string | null }[]> {
  const { data } = await createPublicClient()
    .from("profession_nodes")
    .select("id, name_uz, name_ru, name_en, depth")
    .in("name_uz", QUICK_PROFESSIONS)
    .eq("selectable", true)
    .eq("is_active", true)
    .order("depth");
  const first = new Map<string, { id: string; name_uz: string; name_ru: string; name_en: string | null }>();
  for (const n of data ?? []) if (!first.has(n.name_uz)) first.set(n.name_uz, { id: n.id, name_uz: n.name_uz, name_ru: n.name_ru, name_en: n.name_en });
  return QUICK_PROFESSIONS.flatMap((n) => (first.has(n) ? [first.get(n)!] : []));
}
