/**
 * "E'lonlarim" yorliqlari. Ega (2026-12-14, «Final UX redesign»): to'rtta alohida holat —
 * Faol · To'xtatilgan · Yakunlangan · Qoralama. Har bir e'lon aniq bitta yorliqqa tushadi:
 *  - Faol — saytda ko'rinadi yoki egasidan harakat kutadi (tekshiruvda, rad etilgan, raqam kerak) — holat belgisi bilan;
 *  - To'xtatilgan — egasi to'xtatgan (qayta faollashtirsa bo'ladi) yoki moderator yashirgan;
 *  - Yakunlangan — arxiv: «Ishchi topdim»/«Ishga joylashdim» yoki muddati tugagan;
 *  - Qoralama — hali e'lon qilinmagan (saqlangan, to'lov kutilayotgan, oxirigacha to'ldirilmagan).
 * Avval (2026-11-21): Faol · Yopilgan · Muddati tugagan — eski havolalar (?holat=yopilgan|tugagan, Telegram xabarlarida)
 * «Yakunlangan»ni ochadi.
 */
export type ListingBucket = "active" | "paused" | "finished" | "draft";
export const LISTING_BUCKETS: ListingBucket[] = ["active", "paused", "finished", "draft"];

/** URL dagi ?holat= qiymati ↔ yorliq (o'zbekcha, oddiy) */
const SLUG: Record<ListingBucket, string> = { active: "faol", paused: "toxtatilgan", finished: "yakunlangan", draft: "qoralama" };
const LEGACY: Record<string, ListingBucket> = { yopilgan: "finished", tugagan: "finished" };
export const bucketSlug = (b: ListingBucket) => SLUG[b];
export function parseBucket(raw: string | string[] | undefined): ListingBucket {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v) return "active";
  return LISTING_BUCKETS.find((b) => SLUG[b] === v) ?? LEGACY[v] ?? "active";
}
export const bucketHref = (b: ListingBucket) => (b === "active" ? "/cabinet/elonlar" : `/cabinet/elonlar?holat=${SLUG[b]}`);

/** Vakansiya holati (vacancy_status) → yorliq */
export function vacancyBucket(status: string): ListingBucket {
  if (status === "draft") return "draft";
  if (status === "paused" || status === "hidden") return "paused";
  if (status === "closed" || status === "expired") return "finished";
  return "active"; // active, pending_review, rejected
}

/**
 * Ish izlovchi e'loni. `completed` — e'lon oxirigacha to'ldirilgan (onboarding_completed_at); `paused` — egasi to'xtatgan
 * (0108 paused_at); `moderationState` — my_listing_state.
 */
export function workerBucket(
  w: { status: "listed" | "payment_required" | "stopped"; listedUntil: string | null; moderationState: string; paused?: boolean; completed?: boolean },
  now = Date.now(),
): ListingBucket {
  if (w.completed === false) return "draft";
  if (w.status === "listed") return "active";
  if (w.paused) return "paused";
  if (["moderation_pending", "review", "rejected", "phone_required"].includes(w.moderationState)) return "active";
  if (w.status === "payment_required") return "finished"; // pullik rejimda ko'rinish muddati tugagan
  if (w.listedUntil && new Date(w.listedUntil).getTime() <= now) return "finished";
  if (w.moderationState === "saved") return "draft"; // saqlangan, lekin joylash so'ralmagan
  return "finished"; // «Ishga joylashdim»
}

/** Usta e'loni: faol yoki tekshiruvda/rad — Faol; egasi yashirgan — To'xtatilgan; qoralama (ustalar e'lonining muddati yo'q) */
export function masterBucket(status: string): ListingBucket {
  if (status === "draft") return "draft";
  if (status === "hidden") return "paused";
  return "active";
}
