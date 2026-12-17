import { NextResponse, after, type NextRequest } from "next/server";
import { getSession } from "@/features/auth/session";
import { LIVE_MAX_MS, createLiveCall, hangupLiveCall } from "@/lib/ai/live-transcribe";
import { logAiUsage } from "@/lib/ai/usage";
import { allowRate } from "@/lib/rate-limit";
import { rejectCrossSiteUpload } from "@/lib/security/guard";
import { clientIp, ipBucket, subjectHash } from "@/lib/security/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** javob darhol qaytadi; qolgan vaqt — qo'ng'iroqni LIVE_MAX_MS da uzish uchun (after) */
export const maxDuration = 60;

const LOCALES = new Set(["uz", "oz", "ru", "en"]);

/**
 * POST /api/voice/live (multipart: sdp, locale) — jonli «Ovoz bilan aytish» (ega, 2026-12-16): brauzerning WebRTC taklifi
 * OpenAI'ga (gpt-live-transcribe) bizning kalit bilan yuboriladi, javob SDP qaytadi — so'zlar brauzerga to'g'ridan-to'g'ri
 * keladi. Chegaralar: IP soatiga 30, foydalanuvchi sutkasiga 100, hammaga sutkasiga VOICE_LIVE_DAILY_LIMIT (sukut 1500);
 * qo'ng'iroq 55 soniyada uziladi. Ishlamasa — brauzer oddiy yo'lga (/api/voice, yozib olingan ovoz) o'tadi.
 */
export async function POST(req: NextRequest) {
  const unsafe = rejectCrossSiteUpload(req);
  if (unsafe) return unsafe;
  if (Number(req.headers.get("content-length") ?? 0) > 64 * 1024) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  const session = await getSession();
  if (session?.profile.is_blocked) return NextResponse.json({ ok: false, error: "blocked" }, { status: 403 });

  const form = await req.formData().catch(() => null);
  const sdp = String(form?.get("sdp") ?? "");
  if (!sdp.startsWith("v=") || sdp.length > 60_000) return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  const rawLocale = String(form?.get("locale") ?? "uz");
  const locale = LOCALES.has(rawLocale) ? rawLocale : "uz";

  const ip = ipBucket(clientIp(req.headers));
  const daily = Number(process.env.VOICE_LIVE_DAILY_LIMIT) || 1500;
  const allowed =
    (await allowRate(`voice-live:ip:${subjectHash("ip", ip)}`, 30, 3600)) &&
    (!session || (await allowRate(`voice-live:user:${session.userId}`, 100, 86400))) &&
    (await allowRate("voice-live:day", daily, 86400));
  if (!allowed) return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });

  const started = Date.now();
  const call = await createLiveCall(sdp, locale, subjectHash("user", session?.userId ?? `ip:${ip}`));
  await logAiUsage({
    feature: "voice_live",
    provider: "openai",
    model: process.env.OPENAI_LIVE_TRANSCRIBE_MODEL?.trim() || "gpt-live-transcribe",
    ok: call.ok,
    latencyMs: Date.now() - started,
    error: call.ok ? null : `${call.error}${call.status ? `_${call.status}` : ""}: ${call.detail ?? ""}`,
  });
  if (!call.ok) return NextResponse.json({ ok: false, error: call.error === "not_configured" ? "not_configured" : "failed" }, { status: call.error === "not_configured" ? 503 : 502 });

  // brauzer to'xtatmasa ham (yopilmagan oyna, suiiste'mol) — qo'ng'iroq uziladi
  if (call.callId) {
    const id = call.callId;
    after(async () => {
      await new Promise((r) => setTimeout(r, LIVE_MAX_MS));
      await hangupLiveCall(id);
    });
  }
  return new NextResponse(call.answer, { status: 200, headers: { "content-type": "application/sdp", "Cache-Control": "no-store" } });
}
