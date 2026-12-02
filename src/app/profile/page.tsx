import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMode } from "@/features/mode/server";
import { getT } from "@/lib/i18n/server";
import { requireSession } from "@/features/auth/session";
import { Shell } from "@/components/shared/shell";
import { WorkerProfileView } from "@/features/profile/components/profile-view";
import { EmployerSummary } from "@/features/profile/components/employer-summary";
import { getEmployerSummary } from "@/features/profile/queries";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("profile.meta.profile") };
}

/**
 * /profile:
 * - worker profili bor (va tugallangan) → ish qidiruvchi profili; ish beruvchi rejimida — ish beruvchi kartasi
 * - faqat employer → ish beruvchi qisqacha kartasi
 * - ikkalasi ham yo'q → /onboarding
 */
export default async function ProfilePage() {
  const [session, mode] = await Promise.all([requireSession("/profile"), getMode()]);
  const workerView = session.workerId && session.workerOnboarded ? session.workerId : null;
  const employerView = async () => {
    const summary = session.employerId ? await getEmployerSummary(session.userId) : null;
    return summary ? (
      <Shell>
        <EmployerSummary session={session} data={summary} />
      </Shell>
    ) : null;
  };

  // ish beruvchi rejimida — avval ish beruvchi kartasi, ishchi e'loni bo'lsa ham (ega, 2026-12-02)
  if (mode === "employer") {
    const page = await employerView();
    if (page) return page;
  }
  if (workerView) {
    return (
      <Shell>
        <WorkerProfileView session={session} workerId={workerView} />
      </Shell>
    );
  }
  const page = await employerView();
  if (page) return page;

  if (session.workerId) redirect("/onboarding/worker");
  redirect("/onboarding");
}
