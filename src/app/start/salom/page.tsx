import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { safeInternalPath } from "@/lib/security/safe-path";
import { requireSession } from "@/features/auth/session";
import { getMode } from "@/features/mode/server";
import { HelloScreen } from "@/features/entry/components/hello-screen";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("welcome.entry.hello.title"), robots: { index: false } };
}

/** Kirgandan keyingi yagona oyna: ism va rol (ega, 2026-12-01). Anketa, familiya va telefon so'ralmaydi */
export default async function HelloPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeInternalPath(sp.next, "") || null;
  const [session, mode] = await Promise.all([requireSession(next ? `/start/salom?next=${encodeURIComponent(next)}` : "/start/salom"), getMode()]);
  return <HelloScreen firstName={session.profile.first_name.trim()} mode={mode} next={next} error={sp.error ?? null} />;
}
