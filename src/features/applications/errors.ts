import type { TFunction } from "@/lib/i18n/translate";

/**
 * Action xato kodini foydalanuvchi matniga aylantiradi:
 * avval modul kalitlari (`<ns>.errors.<code>`), keyin `common.errors.<code>`, oxirida umumiy xato.
 */
export function actionErrorText(t: TFunction, code: string, ns: "applications" | "offers" = "applications"): string {
  // kalit satrlari to'liq yozilgan: brauzer lug'ati skaneri (scripts/gen-client-i18n-keys.mjs) ularni ko'rishi uchun
  const own = ns === "offers" ? `offers.errors.${code}` : `applications.errors.${code}`;
  for (const key of [own, `common.errors.${code}`]) {
    const value = t(key);
    if (value !== key) return value;
  }
  return t("common.errors.generic");
}
