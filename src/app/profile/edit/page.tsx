import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n/server";
import { requireSession, requireWorker } from "@/features/auth/session";
import { getMode } from "@/features/mode/server";
import { Shell } from "@/components/shared/shell";
import { ProfileEditor } from "@/features/profile/components/edit/profile-editor";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("profile.meta.edit") };
}

/**
 * /profile/edit — ish izlovchining rezyume tahriri. Faqat ish beruvchi bo'lsa yoki ish beruvchi rejimida (ishchi e'loni
 * bo'lsa ham) → /company/settings: u rejimda "profil" — ish beruvchi profili (ega, 2026-12-02)
 */
export default async function ProfileEditPage() {
  const [pre, mode] = await Promise.all([requireSession("/profile/edit"), getMode()]);
  if (pre.employerId && (!pre.workerId || mode === "employer")) redirect("/company/settings");
  const session = await requireWorker("/profile/edit");
  return (
    <Shell>
      <ProfileEditor session={session} workerId={session.workerId} />
    </Shell>
  );
}
