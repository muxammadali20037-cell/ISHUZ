import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { prefCookie } from "@/lib/security/cookies";
import { LOCALE_COOKIE, isLocale } from "@/lib/i18n/config";
import { ANDROID_APP, APP_COOKIE, isAndroidAppLaunch } from "@/lib/app-platform";
import { appLaunchHtml, appLaunchTarget, isAppLaunchRequest, launchTheme } from "@/lib/app-launch";
import { adminHostRoute } from "@/lib/admin-host";
import { isMalformedRequestPath, safeInternalPath } from "@/lib/security/safe-path";
import { SEARCH_URL_HEADER } from "@/features/find/params";
import { ADMIN_LINK_PATH } from "@/features/auth/admin-login";
import { MAINTENANCE_RETRY_SECONDS, maintenanceBody, maintenanceOn, maintenanceOpen } from "@/lib/maintenance";
import { canonicalRedirect } from "@/lib/canonical-host";

/** Login talab qiladigan yo'llar */
const PROTECTED_PREFIXES = [
  "/onboarding",
  "/applications",
  "/offers",
  "/messages",
  // /saved — ochiq: mehmon pastki menyudan "Saqlanganlar"ni bossa, nima ekani va kirish taklifi ko'rsatiladi (sahifaning o'zi)
  "/notifications",
  "/profile",
  "/settings",
  "/employer",
  // /company/[slug] — ochiq (SEO); faqat boshqaruv sahifalari yopiq
  "/company/settings",
  "/company/join",
  "/workers",
  "/admin",
  "/billing",
];

const NOINDEX = "noindex, nofollow, noarchive";

export async function proxy(request: NextRequest) {
  // Texnik ishlar (bazani ko'chirish): hamma so'rov 503, faqat /api/health ochiq — bazaga hech narsa yozilmaydi
  if (maintenanceOn() && !maintenanceOpen(request.nextUrl.pathname)) {
    const { body, contentType } = maintenanceBody(request.nextUrl.pathname);
    return new NextResponse(body, {
      status: 503,
      headers: { "Content-Type": contentType, "Retry-After": String(MAINTENANCE_RETRY_SECONDS), "Cache-Control": "no-store", "X-Robots-Tag": NOINDEX },
    });
  }

  // Teskari chiziqli yo'l (skanerlar: /about%5C) — Next.js 500 bermasligi uchun darhol 404
  if (isMalformedRequestPath(request.nextUrl.pathname)) {
    return new NextResponse("Not found", { status: 404, headers: { "X-Robots-Tag": NOINDEX, "Content-Type": "text/plain; charset=utf-8" } });
  }

  // Alohida admin host: asosiy saytda /admin yo'q (404), admin hostda faqat panel va kirish
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0]!.trim();

  // Eski Vercel manzili (ishuz.vercel.app) → o'z domeni (APP_URL o'z domeniga almashtirilgach; /api tegilmaydi)
  const canonical = canonicalRedirect({
    host,
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    method: request.method,
    appUrl: process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL,
    vercelEnv: process.env.VERCEL_ENV,
  });
  if (canonical) return NextResponse.redirect(canonical, 308);
  const adminRoute = adminHostRoute(host, request.nextUrl.pathname, process.env.ADMIN_HOST);
  if (adminRoute.kind === "not_found") {
    return new NextResponse("Not found", { status: 404, headers: { "X-Robots-Tag": NOINDEX, "Content-Type": "text/plain; charset=utf-8" } });
  }

  // Android ilova ochilishi ("/?app=android"): kutmasdan yengil birinchi kadr — ilova logotipi ekrani darhol yo'qoladi,
  // sahifa o'zi "/" ga o'tadi (lib/app-launch). Kirish tekshiruvi va ma'lumotlar — keyingi so'rovda.
  if (adminRoute.kind !== "rewrite" && isAppLaunchRequest(request.method, request.nextUrl.pathname, request.nextUrl.searchParams)) {
    const res = new NextResponse(appLaunchHtml(appLaunchTarget(request.nextUrl.searchParams), launchTheme(request.cookies.get("ishuz_theme")?.value)), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": NOINDEX },
    });
    res.cookies.set(APP_COOKIE, ANDROID_APP, prefCookie(60 * 60 * 24 * 365));
    return res;
  }

  // Til: ?lang=ru → shu so'rovning o'zi ham shu tilda chiziladi (Google ruscha sahifani ko'rishi uchun) + cookie
  const lang = request.nextUrl.searchParams.get("lang");
  if (lang && isLocale(lang)) request.cookies.set(LOCALE_COOKIE, lang);

  // Google Play ilovasi (TWA) ichida ochildi — keyingi sahifalar uchun eslab qolamiz (to'lov tugmalari yashiriladi)
  const androidLaunch = isAndroidAppLaunch(request.headers.get("referer"), request.nextUrl.searchParams.get("app"));
  if (androidLaunch) request.cookies.set(APP_COOKIE, ANDROID_APP);

  // /search: URL so'rov qismi layout'ga (rejimga yo'naltirish oqim boshlanmasdan, 307 bilan); boshqa yo'llarda — tashqaridan kelgani o'chiriladi
  if (request.nextUrl.pathname === "/search") request.headers.set(SEARCH_URL_HEADER, request.nextUrl.search);
  else request.headers.delete(SEARCH_URL_HEADER);

  const { response, user } = await updateSession(request);
  const { search } = request.nextUrl;
  // admin hostda "/moderation" → "/admin/moderation" (kirish tekshiruvi ko'chirilgan yo'l bo'yicha)
  const pathname = adminRoute.kind === "rewrite" ? adminRoute.path : request.nextUrl.pathname;
  const adminArea = adminRoute.kind === "rewrite" || adminRoute.admin;
  if (adminArea) response.headers.set("X-Robots-Tag", NOINDEX);

  if (lang && isLocale(lang)) {
    response.cookies.set(LOCALE_COOKIE, lang, prefCookie(60 * 60 * 24 * 365));
  }

  if (androidLaunch) {
    response.cookies.set(APP_COOKIE, ANDROID_APP, prefCookie(60 * 60 * 24 * 365));
  }

  const needsAuth = PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
  if (needsAuth && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth";
    url.search = `?next=${encodeURIComponent(request.nextUrl.pathname + search)}`;
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    if (adminArea) redirect.headers.set("X-Robots-Tag", NOINDEX);
    return redirect;
  }

  // kirgan foydalanuvchiga kirish ekranlari (usul, raqam, kod) kerak emas — kelgan joyiga.
  // Admin emailidagi havola bundan mustasno: boshqa hisob bilan kirilgan brauzerda ham ochilishi kerak
  if ((pathname === "/auth" || pathname.startsWith("/auth/")) && user && pathname !== ADMIN_LINK_PATH) {
    const next = request.nextUrl.searchParams.get("next");
    const url = request.nextUrl.clone();
    // faqat shu saytdagi manzil; so'rov qismi (?step=4) saqlanadi — kirgandan keyin aynan to'xtagan qadamga qaytiladi
    const safe = safeInternalPath(next, adminArea ? "/admin" : "/");
    const [path, query] = safe.split("?");
    url.pathname = path || "/";
    url.search = query ? `?${query}` : "";
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  if (adminRoute.kind === "rewrite") {
    const url = request.nextUrl.clone();
    url.pathname = adminRoute.path;
    const rewrite = NextResponse.rewrite(url, { request: { headers: request.headers } });
    response.cookies.getAll().forEach((c) => rewrite.cookies.set(c));
    rewrite.headers.set("X-Robots-Tag", NOINDEX);
    return rewrite;
  }

  return response;
}

export const config = {
  matcher: [
    // Statik fayllar, rasm optimizatsiyasi va brauzer lug'ati (/api/i18n — sessiyasiz, keshlanadi) dan tashqari hamma yo'llar
    "/((?!_next/static|_next/image|api/i18n/|favicon.ico|icons|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|mp4)$).*)",
  ],
};
