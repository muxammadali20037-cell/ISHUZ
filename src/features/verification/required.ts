import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Ish beruvchini tasdiqlash yoqilganmi (admin sozlamasi `employer_verification_required`; ega 2026-12-01 o'chirdi).
 * Sozlama ommaviy emas va `setting_bool` foydalanuvchiga yopiq (0056) — faqat shu bitta kalit serverda o'qiladi.
 * Xato bo'lsa — yoqilgan deb hisoblanadi (bazadagi darvoza bilan bir xil standart).
 */
export async function employerVerificationRequired(): Promise<boolean> {
  try {
    const { data, error } = await createAdminClient().from("app_settings").select("value").eq("key", "employer_verification_required").maybeSingle();
    if (error || !data) return true;
    return data.value !== false && data.value !== "false";
  } catch {
    return true;
  }
}
