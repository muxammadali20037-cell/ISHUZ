import "server-only";

import { after } from "next/server";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { ActionResult } from "@/features/auth/actions";
import type { TFunction } from "@/lib/i18n/translate";
import { createAdminClient } from "@/lib/supabase/admin";
import { errorCode } from "@/lib/utils";
import { isVerifiedPhotoPath } from "@/features/post/photo-finalize";
import { banIfRuleBlock } from "@/features/moderation/enforce";
import { checkStoredPhotos } from "@/features/moderation/service";
import { attachDraftImage } from "@/features/listing-image/server";
import { postListingNow } from "@/features/telegram-channel/autopost";
import { getDistricts, getRegions } from "@/lib/reference";
import { checkMasterText } from "./content-check";
import { getMasterCategories } from "./queries";
import { masterSlug } from "./slug";
import { MASTER_PHOTOS_MAX, MASTER_SERVICES_MAX, type MasterListingStatus } from "./types";

/** foydalanuvchining o'z huquqi bilan ishlaydigan mijoz: saytda — cookie sessiyasi, botda — bot/user-client */
type Db = SupabaseClient<Database>;
type NameRow = { name_uz: string; name_ru: string; name_en?: string | null; name_oz?: string | null } | null | undefined;

/** checkMasterText natijasidan jazo uchun "block" topilmasi */
const verdictBlock = (v: { category: string | null; rule: string | null }) => (v.category && v.rule ? { category: v.category, rule: v.rule } : null);

export const quickMasterSchema = z.object({
  categoryId: z.uuid(),
  services: z
    .array(z.string().transform((s) => s.replace(/\s+/g, " ").trim()).pipe(z.string().min(2).max(40)))
    .min(1)
    .max(MASTER_SERVICES_MAX),
  firstName: z.string().transform((s) => s.replace(/\s+/g, " ").trim()).pipe(z.string().min(2).max(40)),
  lastName: z.string().transform((s) => s.replace(/\s+/g, " ").trim()).pipe(z.string().max(40)),
  regionId: z.uuid(),
  districtId: z.uuid().nullable(),
  phone: z.string().regex(/^\+998\d{9}$/),
  photos: z.array(z.string().max(200)).max(MASTER_PHOTOS_MAX),
  /** oxirgi oynada yaratilgan AI rasm qoralamasi (0089) — joylanganda e'longa biriktiriladi */
  imageDraft: z.uuid().nullable().optional(),
  /** AI bilan tayyorlangan (usta ko'rib, tahrirlagan) matn va faktlar — bo'lmasa sarlavha/tavsif tanlanganlardan */
  title: z.string().transform((s) => s.replace(/\s+/g, " ").trim()).pipe(z.string().min(3).max(120)).nullable().optional(),
  description: z.string().transform((s) => s.replace(/[ \t]+/g, " ").trim()).pipe(z.string().min(10).max(3000)).nullable().optional(),
  experienceYears: z.number().int().min(0).max(60).nullable().optional(),
  priceFrom: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  priceTo: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  workFrom: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(),
  workTo: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(),
  serviceArea: z.string().transform((s) => s.replace(/\s+/g, " ").trim()).pipe(z.string().max(120)).nullable().optional(),
});
export type QuickMasterInput = z.infer<typeof quickMasterSchema>;

/**
 * Usta (xizmat) e'lonini joylash — saytdagi oynama-oyna oyna va Telegram bot uchun umumiy (2026-12-24).
 * Darhol avtomatik tekshiruv: matn — qoidalar (taqiqlangan bo'lsa saqlanmaydi, og'ir bo'lsa bloklanadi); ish namunalari —
 * AI rasm tekshiruvi. Hammasi toza — e'lon shu zahoti "active"; shubha bo'lsa (yoki rasmni tekshirib bo'lmasa) — admin
 * navbatida ("pending_review"). Sarlavha va tavsif faqat tanlanganlardan (o'ylab topilmaydi); narx — "Kelishiladi".
 * Kesh yangilash — chaqiruvchida.
 */
export async function publishMasterAs(
  db: Db,
  userId: string,
  v: QuickMasterInput,
  i18n: { t: TFunction; name: (row: NameRow) => string },
): Promise<ActionResult<{ id: string; status: MasterListingStatus; categorySlug: string }>> {
  const { t, name } = i18n;
  const [categories, regions, districts] = await Promise.all([getMasterCategories(), getRegions(), getDistricts()]);
  const category = categories.find((c) => c.id === v.categoryId);
  const region = regions.find((r) => r.id === v.regionId);
  const district = v.districtId ? districts.find((d) => d.id === v.districtId && d.region_id === v.regionId) : null;
  if (!category || !region || (v.districtId && !district)) return { ok: false, error: "validation" };
  const services = [...new Set(v.services)];
  const displayName = [v.firstName, v.lastName].filter(Boolean).join(" ").slice(0, 60);
  const title = (v.title || (services.length === 1 ? services[0]! : name(category))).slice(0, 120);
  const place = [name(region), district ? name(district) : null].filter(Boolean).join(", ");
  const description = (v.description || t("masters.wizard.description", { category: name(category), services: services.join(", "), place })).slice(0, 3000);
  const priceFrom = v.priceFrom ?? null;
  const priceTo = v.priceTo !== null && v.priceTo !== undefined && (priceFrom === null || v.priceTo >= priceFrom) ? v.priceTo : null;
  const serviceArea = v.serviceArea || null;

  const verdict = checkMasterText({ displayName, title, description, services, serviceArea });
  if (verdict.blocked) {
    if (await banIfRuleBlock(userId, verdictBlock(verdict), "master_listing")) return { ok: false, error: "blocked" };
    return { ok: false, error: "prohibited" };
  }
  if (v.photos.some((p) => !isVerifiedPhotoPath(userId, p))) return { ok: false, error: "photo_invalid" };

  const id = crypto.randomUUID();
  const { error } = await db.from("master_listings").insert({
    id,
    owner_profile_id: userId,
    slug: masterSlug(title, id),
    status: "pending_review",
    category_id: category.id,
    display_name: displayName,
    title,
    description,
    experience_years: v.experienceYears ?? 0,
    services,
    region_id: region.id,
    district_id: district?.id ?? null,
    service_area: serviceArea,
    phone: v.phone,
    // ega: mijozlar qo'ng'iroq qilsin — telefon e'londa ko'rinadi (oynada aytiladi)
    phone_public: true,
    // narx aytilmagan bo'lsa — "Kelishiladi"
    price_negotiable: priceFrom === null && priceTo === null,
    price_from: priceFrom,
    price_to: priceTo,
    work_from: v.workFrom && v.workTo ? v.workFrom : null,
    work_to: v.workFrom && v.workTo ? v.workTo : null,
    photos: v.photos,
  });
  if (error) return { ok: false, error: errorCode(error) };

  // matnda shubha yo'q va rasmlar toza — darhol katalogda (server kaliti; holat o'tishini bazadagi trigger ruxsat beradi)
  let status: MasterListingStatus = "pending_review";
  if (!verdict.flags.length && process.env.SUPABASE_SERVICE_ROLE_KEY && (await checkStoredPhotos(v.photos)) === "allow") {
    const { data: live } = await createAdminClient()
      .from("master_listings")
      .update({ status: "active" })
      .eq("id", id)
      .eq("status", "pending_review")
      .select("status")
      .maybeSingle();
    if (live?.status === "active") status = "active";
  }
  // AI rasm (bo'lsa): faqat shu odamning tayyor qoralamasi; xato e'lonni to'xtatmaydi
  if (v.imageDraft) await attachDraftImage("master", v.imageDraft, id, userId);
  // darhol katalogda bo'lsa — kanalga ham darhol (ishchi e'lonlari kanaliga; ega, 2026-11-24). Tekshiruvdagisi — tasdiqlangach
  // oddiy navbat bilan (fon qadami: published_at oxirgi 24 soatda)
  if (status === "active") after(() => postListingNow("master", id));
  return { ok: true, data: { id, status, categorySlug: category.slug } };
}
