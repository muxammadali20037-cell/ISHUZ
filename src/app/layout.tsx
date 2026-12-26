import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { FONT_SIZE_COOKIE, fontSizeAttr, parseFontSize } from "@/lib/font-size";
import { MODE_COOKIE, parseMode } from "@/features/mode/mode";
import { getLocale, getT } from "@/lib/i18n/server";
import { clientDictPath } from "@/lib/i18n/client-dict";
import { getServerEnv } from "@/lib/env";
import { CelebrationListener } from "@/components/shared/celebration-listener";
import { SPLASH_BOOT, Splash } from "@/components/shared/splash";
import { EARLY_BOOT } from "@/components/shared/early-boot";
import { Providers } from "./providers";
import "./globals.css";
import { BRAND } from "@/config/brand";
import { DEFAULT_OG_IMAGE } from "@/lib/seo";
import { ADMIN_LINK_PATH } from "@/features/auth/admin-login";
import { adminBaseUrl } from "@/features/auth/admin-password";

/**
 * Telegram ichidamizmi: ishga tushirish manzilida #tgWebAppData..., keyingi sahifalarda SDK saqlagan
 * sessionStorage "__telegram__initParams" yoki Telegram webview obyekti. Shunda SDK parser-bloklovchi yuklanadi
 * (window.Telegram.WebApp gidratsiyadan oldin tayyor). Yuklanmasa — qayta urinadi; "tg-sdk" hodisasi TelegramProvider'ga.
 */
const TELEGRAM_SDK_LOADER = `(function(){try{var u="https://telegram.org/js/telegram-web-app.js",tg=/tgWebApp/.test(location.hash+location.search)||!!window.TelegramWebviewProxy;try{tg=tg||/tgWebApp/.test(sessionStorage.getItem("__telegram__initParams")||"")}catch(e){}if(!tg)return;window.__tgSdkRetry=function(){var s=document.createElement("script");s.src=u;s.onload=function(){dispatchEvent(new Event("tg-sdk"))};document.head.appendChild(s)};document.write('<script src="'+u+'" onload="dispatchEvent(new Event(\\'tg-sdk\\'))" onerror="__tgSdkRetry()"><\\/script>')}catch(e){}})();`;

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  const { GOOGLE_SITE_VERIFICATION, YANDEX_VERIFICATION } = getServerEnv();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
    title: { default: t("common.meta.title"), template: `%s · ${BRAND.name}` },
    description: t("common.meta.description"),
    keywords: t("common.meta.keywords"),
    applicationName: BRAND.name,
    manifest: "/manifest.webmanifest",
    icons: { icon: [{ url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" }, { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }], apple: "/icons/apple-touch-icon.png" },
    openGraph: { type: "website", siteName: BRAND.name, images: [DEFAULT_OG_IMAGE], locale: locale === "ru" ? "ru_RU" : locale === "en" ? "en_US" : "uz_UZ", alternateLocale: ["uz_UZ", "ru_RU", "en_US"].filter((l) => l !== (locale === "ru" ? "ru_RU" : locale === "en" ? "en_US" : "uz_UZ")) },
    appleWebApp: { capable: true, statusBarStyle: "default", title: BRAND.name },
    verification: {
      google: GOOGLE_SITE_VERIFICATION,
      yandex: YANDEX_VERIFICATION,
    },
  };
}

export const viewport: Viewport = {
  // standart — kunduzgi rejim (tungi faqat sozlamalarda tanlansa)
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // klaviatura ochilganda sahifa balandligi qisqaradi (Android Chrome): yopishqoq tugmalar klaviatura ustida qoladi (F2)
  interactiveWidget: "resizes-content",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const cookieStore = await cookies();
  const theme = cookieStore.get("ishuz_theme")?.value;
  // harflar kattaligi (sozlamalarda tanlanadi) — birinchi chizishdayoq
  const fs = fontSizeAttr(parseFontSize(cookieStore.get(FONT_SIZE_COOKIE)?.value));
  // ish beruvchi paneli — o'z rangida (globals.css: html[data-panel="employer"]); rol almashganda router.refresh yangilaydi
  const panel = parseMode(cookieStore.get(MODE_COOKIE)?.value) === "employer" ? "employer" : undefined;
  // brauzer lug'ati — alohida keshlanadigan fayl (HTML ichida emas), sahifa bilan bir vaqtda yuklana boshlaydi
  const dictSrc = clientDictPath(locale);
  // pastki o'ngdagi dumaloq tugma — rasmiy Telegram kanalga (FeedbackFab); havola sozlanmagan bo'lsa — taklif/shikoyat oynasi
  const social = getServerEnv().SOCIAL_TELEGRAM_URL;
  const channelUrl = social?.startsWith("https://") ? social : null;
  const adminLink = JSON.stringify(`${adminBaseUrl()}${ADMIN_LINK_PATH}`).replace(/</g, "\\u003c");
  return (
    // "oz" — ilova ichki kodi, BCP-47 da yo'q: ekran o'qigichi o'zbek kirill matnini taniy olishi uchun "uz-Cyrl"
    <html lang={locale === "oz" ? "uz-Cyrl" : locale} className={theme === "dark" ? "dark" : undefined} data-panel={panel} data-fs={fs} suppressHydrationWarning>
      <head>
        <link rel="preload" href={dictSrc} as="fetch" crossOrigin="anonymous" />
        {/* jonlanishdan oldingi bosishlarni eslab qolish va haqiqiy telefonlardagi tezlik (early-boot.ts) — eng birinchi */}
        <script dangerouslySetInnerHTML={{ __html: EARLY_BOOT }} />
        {/* Telegram Mini App SDK faqat Telegram ichida (gidratsiyadan oldin, avvalgidek). Oddiy brauzerda yuklanmaydi —
            tashqi skript kutilmagani uchun sahifa darhol "jonlanadi" (bosishlar kechikmaydi) */}
        <script dangerouslySetInnerHTML={{ __html: TELEGRAM_SDK_LOADER }} />
        {/* ochilish ekrani sessiyada bir marta: kerak bo'lmasa birinchi chizishdan oldin yashiriladi */}
        <script dangerouslySetInnerHTML={{ __html: SPLASH_BOOT }} />
        {/* Admin emailidagi havola Supabase sozlamasiga ko'ra boshqa sahifaga (Site URL) tushsa — tokenlar bilan o'z sahifasiga
            (alohida admin domeni bo'lsa — o'sha domenga: panel faqat u yerda ochiladi) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var h=location.hash,u=${adminLink};if(h&&/[#&]type=recovery(&|$)/.test(h)&&/[#&]access_token=/.test(h)&&location.origin+location.pathname!==u)location.replace(u+h);}catch(e){}})();`,
          }}
        />
        {/* Mavzu: cookie yo'q — kunduzgi (ega, 2026-11-17); "system" tanlangan bo'lsa — qurilma sozlamasiga qarab; gidratsiyadan oldin (miltillashsiz) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var m=document.cookie.match(/(?:^|; )ishuz_theme=(dark|light|system)/);var d=m?(m[1]==='system'?window.matchMedia('(prefers-color-scheme: dark)').matches:m[1]==='dark'):false;document.documentElement.classList.toggle('dark',d);}catch(e){}})();`,
          }}
        />
      </head>
      <body className="font-sans">
        <Splash />
        <Providers locale={locale} dictSrc={dictSrc} dictFullSrc={clientDictPath(locale, true)} channelUrl={channelUrl}>
          {children}
          <CelebrationListener />
        </Providers>
      </body>
    </html>
  );
}
