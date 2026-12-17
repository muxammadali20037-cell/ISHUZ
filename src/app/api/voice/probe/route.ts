import { NextResponse, type NextRequest } from "next/server";
import { probeLive } from "@/lib/ai/live-transcribe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createHash, timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/voice/probe?k=… — jonli ovoz xizmati (OpenAI Realtime) ulanganini tekshirish: sessiya sozlamasi qabul qilinadimi
 * va qo'ng'iroq ochiladimi. Faqat bazada (app_settings.voice_probe = { hash, sdp, until }) qo'yilgan bir martalik kalit bilan;
 * kalit bo'lmasa yoki muddati o'tgan bo'lsa — 404. Kalit, token va SDP javobi qaytarilmaydi.
 */
export async function GET(req: NextRequest) {
  const k = req.nextUrl.searchParams.get("k") ?? "";
  const admin = createAdminClient();
  const { data } = await admin.from("app_settings").select("value").eq("key", "voice_probe").maybeSingle();
  const v = (data?.value ?? null) as { hash?: string; sdp?: string; until?: string } | null;
  const hash = createHash("sha256").update(k).digest("hex");
  const same = !!v?.hash && v.hash.length === hash.length && timingSafeEqual(Buffer.from(v.hash), Buffer.from(hash));
  if (!same || k.length < 20 || !v?.until || Date.parse(v.until) < Date.now()) return NextResponse.json({ error: "not_found" }, { status: 404 });
  // bir martalik
  await admin.from("app_settings").delete().eq("key", "voice_probe");
  return NextResponse.json(await probeLive(typeof v.sdp === "string" ? v.sdp : null), { headers: { "Cache-Control": "no-store" } });
}
