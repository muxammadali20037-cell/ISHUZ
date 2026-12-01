import { NextResponse, type NextRequest } from "next/server";
import { isCronAuthorized } from "@/features/notifications/cron-auth";
import { runSearchPing } from "@/features/search-ping/ping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Kuniga bir marta (vercel.json crons): yopilgan / muddati o'tgan vakansiyalarni Google va Yandex'ga bildirish (yangi
 * e'lonlar fon tick'ida darhol ketadi; tick faqat navbatda ish bo'lsa chaqiriladi). Auth: Authorization: Bearer CRON_SECRET.
 */
async function handle(req: NextRequest) {
  if (!isCronAuthorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // Vercel OIDC tokeni — Google kalitsiz ulanishi uchun (search-ping/ping.ts)
  const result = await runSearchPing({ oidcToken: req.headers.get("x-vercel-oidc-token") });
  return NextResponse.json({ ok: true, ...result, at: new Date().toISOString() });
}

export const GET = handle;
export const POST = handle;
