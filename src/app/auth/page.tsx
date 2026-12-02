import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getT } from "@/lib/i18n/server";
import { getServerEnv } from "@/lib/env";
import { safeInternalPath } from "@/lib/security/safe-path";
import { getMode } from "@/features/mode/server";
import { LoginMethods } from "@/features/auth/components/auth-form";
import { phoneLoginHref } from "@/features/entry/auth-links";
import { isAdminPath } from "@/lib/admin-host";
import { adminUiEnabled } from "@/lib/features";
import { ADMIN_LOGIN_PATH } from "@/features/auth/admin-login";
import { googleLoginEnabled } from "@/features/auth/google-login";
import { googleLoginAllowedIn } from "@/features/auth/google-profile";
import { EntryAside } from "@/features/entry/components/entry-aside";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("auth.title"), robots: { index: false } };
}

/**
 * 6-ekran: kirish usuli (Telegram / Google — Supabase'da yoqilgan bo'lsa / telefon; admin panelga kirishda — yana email + parol). `?next=` — kirgandan keyin qaytiladigan joy (yo'q bo'lsa — /start: yangi
 * foydalanuvchi rol va profilga, qaytgan — bosh sahifasiga). `?phone=` (e'lon formasida yozilgan raqam) — to'g'ridan-to'g'ri
 * raqam ekraniga, qayta yozdirmasdan.
 *
 * 2026-12-01 (ega: "kirishni soddalashtir", rol oynasini olib tashlash tanlandi): kirish — bitta oyna. Rol bu yerda
 * so'ralmaydi: yangi foydalanuvchidan ism bilan birga keyingi oynada (/start/salom), qaytgan foydalanuvchi — oxirgi rolida.
 * Eski `?role=1` havolalari ham shu oynani ochadi (parametr hech narsa bermaydi).
 */
export default async function AuthPage({ searchParams }: { searchParams: Promise<{ next?: string; phone?: string; google?: string }> }) {
  const [mode, { next: rawNext, phone: rawPhone, google: googleParam }, google, reqHeaders] = await Promise.all([getMode(), searchParams, googleLoginEnabled(), headers()]);
  // Google tugmasi serverda ham chiziladi (JS yuklanguncha bo'sh joy qolib, keyin tugmalar surilmasin); o'rnatilgan oynalar
  // (Instagram, WebView) — brauzer belgisidan; Telegram Mini App — mijozda qo'shimcha tekshiriladi
  const googleUa = googleLoginAllowedIn(reqHeaders.get("user-agent") ?? "", false);
  const next = safeInternalPath(rawNext, "") || "/start";
  const phone = rawPhone && /^\+998\d{9}$/.test(rawPhone) ? rawPhone : null;
  const phoneHref = phoneLoginHref({ next, phone });
  if (phone && mode) redirect(phoneHref);
  // admin panelga kirish: "orqaga" va "kirmasdan ko'rish" yo'q (alohida admin domenida ommaviy sahifalar ochilmaydi)
  const adminLogin = isAdminPath(next.split("?")[0] ?? "");
  const botUsername = getServerEnv().TELEGRAM_BOT_USERNAME?.replace(/^@/, "") || null;
  return (
    <LoginMethods
      next={next}
      phoneHref={phoneHref}
      botUsername={botUsername}
      backHref={adminLogin ? null : "/"}
      showBrowse={!adminLogin}
      adminEmailHref={adminLogin && adminUiEnabled() ? `${ADMIN_LOGIN_PATH}?next=${encodeURIComponent(next)}` : null}
      google={google && !adminLogin}
      googleUa={googleUa}
      googleFailed={googleParam === "failed"}
      // admin panelga kirishda brend paneli yo'q (alohida admin domeni, ommaviy vakansiyalar ko'rsatilmaydi)
      aside={adminLogin ? undefined : <EntryAside mode={mode} />}
    />
  );
}
