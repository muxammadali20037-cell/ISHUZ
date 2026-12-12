import { NextResponse, type NextRequest } from "next/server";
import { isCronAuthorized } from "@/features/notifications/cron-auth";
import { sendDailyChanges } from "@/features/admin/daily-changes.server";
import { reportError } from "@/lib/monitoring";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * «Bugungi o'zgarishlar» (docs/CHANGELOG.md) adminlarga — saytdagi bildirishnoma + Telegram bot (outbox orqali).
 * pg_cron `ishuz-daily-changes` (0107) har kuni 16:00 UTC = 21:00 Toshkent chaqiradi; boshqa paytda hech narsa qilmaydi.
 * Qo'lda sinash: ?force=1 (takror yubormaydi — dedupe_key: admin + kun).
 * Auth: Authorization: Bearer CRON_SECRET yoki x-cron-secret.
 */
async function handle(req: NextRequest) {
  if (!isCronAuthorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const force = req.nextUrl.searchParams.get("force") === "1";
    const result = await sendDailyChanges(new Date(), { force });
    return NextResponse.json({ ok: true, ...result, at: new Date().toISOString() });
  } catch (e) {
    await reportError(e, { where: "cron-daily-changes" });
    return NextResponse.json({ ok: false, error: "internal" }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
