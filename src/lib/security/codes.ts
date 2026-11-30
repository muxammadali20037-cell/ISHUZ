/**
 * security_events.reason_code ustuni faqat `^[a-z0-9_.]{2,64}$` ni qabul qiladi (CHECK). Chaqiruvchilar ba'zan xato
 * matnini beradi ("verifyOtp: Token has expired") — u CHECK'dan o'tmay, hodisa jurnalga tushmasdi (23514).
 * Bu funksiya istalgan matnni shu formatga keltiradi: kichik harf, ruxsat etilmagan belgilar "_", uzunligi 64 gacha.
 */
export function toReasonCode(input: string | null | undefined, fallback = "unknown"): string {
  const code = String(input ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9_.]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[_.]+|[_.]+$/g, "")
    .slice(0, 64)
    .replace(/[_.]+$/g, "");
  return code.length >= 2 ? code : fallback;
}
