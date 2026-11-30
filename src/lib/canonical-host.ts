/**
 * O'z domeni (ishtopdim.uz) ulangach eski Vercel manzili (ishuz.vercel.app) dagi SAHIFALAR doimiy (308) yangi domenga
 * o'tkaziladi — Google bitta manzilni indekslaydi, foydalanuvchi eski havola bilan kelsa ham yangi domenda bo'ladi.
 *
 * Faqat APP_URL o'z domeniga almashtirilgandan keyin ishlaydi (APP_URL hali *.vercel.app bo'lsa — hech narsa qilmaydi).
 * `/api/*` ATAYLAB o'tkazilmaydi: Telegram webhook, Payme/Click, pg_cron (pg_net) qayta yo'naltirishga ergashmaydi —
 * ular eski manzilda ham ishlayveradi, ularni yangi manzilga alohida o'tkazamiz. Preview deploylar ham tegilmaydi.
 */
const SKIP_PREFIXES = ["/api/", "/_next/", "/.well-known/"];

/** APP_URL dan host (masalan "ishtopdim.uz"); noto'g'ri bo'lsa — null */
export function siteHost(appUrl: string | undefined | null): string | null {
  if (!appUrl) return null;
  try {
    return new URL(appUrl).host || null;
  } catch {
    return null;
  }
}

export interface CanonicalInput {
  host: string;
  pathname: string;
  search: string;
  method: string;
  appUrl: string | undefined;
  /** process.env.VERCEL_ENV: "production" | "preview" | "development" */
  vercelEnv: string | undefined;
}

/** Qayta yo'naltirish manzili yoki null (o'tkazilmaydi) */
export function canonicalRedirect({ host, pathname, search, method, appUrl, vercelEnv }: CanonicalInput): string | null {
  if (vercelEnv !== "production") return null;
  if (method !== "GET" && method !== "HEAD") return null;
  const target = siteHost(appUrl);
  if (!target || target.endsWith(".vercel.app") || !appUrl!.startsWith("https://")) return null;
  const from = host.toLowerCase().split(":")[0]!;
  if (!from.endsWith(".vercel.app") || from === target) return null;
  if (pathname === "/api" || SKIP_PREFIXES.some((p) => pathname.startsWith(p))) return null;
  return `https://${target}${pathname}${search}`;
}
