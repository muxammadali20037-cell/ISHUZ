import type { NextConfig } from "next";
import { adminSecurityHeaders, baseSecurityHeaders } from "./src/lib/security/headers";

const supabaseHost = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : undefined;
  } catch {
    return undefined;
  }
})();

const nextConfig: NextConfig = {
  // E2E stendi o'z build'ini alohida papkada saqlaydi (oddiy build'ni ustidan yozmaydi); odatda .next
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // bir marta ochilgan sahifaga 60 s ichida qaytish — serverni kutmasdan, darhol (orqaga/oldinga va menyu bo'ylab yurish).
    // Server amallari (revalidatePath, router.refresh) va cookie o'zgarishi keshni o'zi tozalaydi.
    // static — to'liq oldindan yuklangan sahifalar (pastki menyu bo'limlari, prefetch={true}) ham 60 s (odatiy 5 daqiqa emas):
    // E'lonlarim va Profil'dagi raqamlar bir daqiqadan ortiq eskirmaydi
    staleTimes: { dynamic: 60, static: 60 },
  },
  // PDF CV shriftlari serverless funksiyaga qo'shiladi (fs orqali o'qiladi)
  outputFileTracingIncludes: {
    "/api/telegram/webhook": ["./src/features/cv/fonts/*"],
    "/api/cv/pdf": ["./src/features/cv/fonts/*"],
    "/api/promo/vacancy/*": ["./src/features/cv/fonts/*", "./src/assets/brand/ishtopdim-mark.png"],
    // kunlik «Bugungi o'zgarishlar» hisoboti manbasi (fs orqali o'qiladi)
    "/api/cron/daily-changes": ["./docs/CHANGELOG.md"],
  },
  images: {
    // faqat o'z Supabase loyihamiz va Telegram avatarlari (boshqa *.supabase.co loyihalari orqali proksi yo'q)
    remotePatterns: [
      { protocol: "https", hostname: "t.me" },
      ...(supabaseHost ? [{ protocol: "https" as const, hostname: supabaseHost }] : []),
    ],
  },
  // moslik olib tashlandi (ega, 2026-11-22: "moslik umuman kerak emas") — eski havolalar sahifa chizilmasdan (HTTP 307) tegishli
  // joyga: "Sizga mos" → E'lonlarim, "Moslik tahlili" → vakansiyaning o'zi, "PRO kuzatuv" → Profil
  async redirects() {
    return [
      { source: "/cabinet/matches", destination: "/cabinet/elonlar", permanent: false },
      { source: "/jobs/:slug/moslik", destination: "/jobs/:slug", permanent: false },
      { source: "/ai-alerts", destination: "/cabinet", permanent: false },
    ];
  },
  async headers() {
    const csp = {
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      dev: process.env.NODE_ENV !== "production",
      https: (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://"),
    };
    // `has` host — portsiz hostname, regex sifatida (nuqtalar ekranlanadi)
    const adminHost = process.env.ADMIN_HOST?.trim().toLowerCase().split(":")[0]?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      // CSP, HSTS, nosniff va h.k. (src/lib/security/headers.ts). Keyingi qoidalar bir xil kalitni ustidan yozadi.
      { source: "/(.*)", headers: baseSecurityHeaders(csp) },
      // admin panel ramkaga olinmaydi va keshlanmaydi (alohida hostda ham, /admin yo'lida ham)
      { source: "/admin/:path*", headers: adminSecurityHeaders(csp) },
      { source: "/admin", headers: adminSecurityHeaders(csp) },
      ...(adminHost ? [{ source: "/(.*)", has: [{ type: "host" as const, value: adminHost }], headers: adminSecurityHeaders(csp) }] : []),
    ];
  },
};

export default nextConfig;
