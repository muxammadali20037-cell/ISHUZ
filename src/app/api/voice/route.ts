import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/features/auth/session";
import { transcribeAudio } from "@/lib/ai/transcribe";
import { allowRate } from "@/lib/rate-limit";
import { rejectCrossSiteUpload } from "@/lib/security/guard";
import { clientIp, ipBucket, subjectHash } from "@/lib/security/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 45;

/** ~60 soniyalik ovoz (opus ~16 kbit/s ≈ 120 KB; iPhone m4a ~ 0,5 MB) — zaxira bilan */
const VOICE_MAX_BYTES = 1_500_000;
const EXT: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/m4a": "m4a",
  "audio/aac": "m4a",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
};
const LOCALES = new Set(["uz", "oz", "ru", "en"]);

/**
 * POST /api/voice (multipart: file, locale) — «Ovoz bilan yozish» (ega, 2026-12-16): aytilgan gap matnga aylanadi va
 * qidiruv/e'lon maydoniga tushadi. Javob: { ok, text } yoki { ok: false, error }. Mehmon ham (asosiy ekrandagi qidiruv):
 * IP bo'yicha soatiga 40, kirgan foydalanuvchiga sutkasiga 150, hammaga sutkasiga VOICE_DAILY_LIMIT (sukut — 3000 ≈ $7)
 * — xarajat chegarasi. Ovoz saqlanmaydi.
 */
export async function POST(req: NextRequest) {
  const unsafe = rejectCrossSiteUpload(req);
  if (unsafe) return unsafe;
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > VOICE_MAX_BYTES + 16 * 1024) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });

  const session = await getSession();
  if (session?.profile.is_blocked) return NextResponse.json({ ok: false, error: "blocked" }, { status: 403 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof Blob) || file.size < 1) return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  if (file.size > VOICE_MAX_BYTES) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  const mime = (file.type.split(";")[0] ?? "").trim().toLowerCase();
  const ext = EXT[mime];
  if (!ext) return NextResponse.json({ ok: false, error: "bad_audio" }, { status: 415 });
  const rawLocale = String(form?.get("locale") ?? "uz");
  const locale = LOCALES.has(rawLocale) ? rawLocale : "uz";

  const ipHash = subjectHash("ip", ipBucket(clientIp(req.headers)));
  const daily = Number(process.env.VOICE_DAILY_LIMIT) || 3000;
  const allowed =
    (await allowRate(`voice:ip:${ipHash}`, 40, 3600)) && (!session || (await allowRate(`voice:user:${session.userId}`, 150, 86400))) && (await allowRate("voice:day", daily, 86400));
  if (!allowed) return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });

  const res = await transcribeAudio(new Blob([await file.arrayBuffer()], { type: mime }), `voice.${ext}`, locale);
  const status = res.ok ? 200 : res.error === "not_configured" ? 503 : 200;
  return NextResponse.json(res, { status, headers: { "Cache-Control": "no-store" } });
}
