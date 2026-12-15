import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { allowRateLocal } from "@/lib/rate-limit";
import { getSessionUserId } from "@/features/auth/session";
import { trackServer } from "@/features/analytics/server";
import { isClientEvent } from "@/features/analytics/events";
import { sweepSoon } from "@/features/moderation/sweep-trigger";
import { autopostSoon } from "@/features/telegram-channel/autopost-trigger";
import { rejectUnsafeRequest } from "@/lib/security/guard";
import { clientIp, ipBucket, subjectHash } from "@/lib/security/request";

const COOKIE = "ib_aid";
const body = z.object({ name: z.string().max(40), props: z.record(z.string(), z.unknown()).optional() });

/** Voronka hodisalari: profil id yoki tasodifiy anonim id (shaxsiy ma'lumot yozilmaydi) */
export async function POST(request: NextRequest) {
  if (rejectUnsafeRequest(request)) return new NextResponse(null, { status: 403 });
  let parsed;
  try {
    parsed = body.safeParse(JSON.parse((await request.text()).slice(0, 2000)));
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (!parsed.success || !isClientEvent(parsed.data.name)) return new NextResponse(null, { status: 400 });
  // limit kaliti — IP ning HMAC'i; bazasiz, server xotirasida (2026-12-15: bazadagi umumiy hisoblagich qatori operator IP'si
  // orqali kelgan ko'p foydalanuvchining hodisalarini navbatga qo'yib, sahifa so'rovlarini ham sekinlashtirardi)
  if (!allowRateLocal(`evt:${subjectHash("ip", ipBucket(clientIp(request.headers)))}`, 600, 3600)) return new NextResponse(null, { status: 429 });
  const existing = request.cookies.get(COOKIE)?.value;
  const anon = existing && /^[A-Za-z0-9_-]{8,64}$/.test(existing) ? existing : randomBytes(16).toString("base64url");
  // faqat foydalanuvchi ID'si (JWT'dan, bazaga so'rovsiz) — har bosishda profil so'ralmaydi (2026-12-02, "qotyapti")
  const userId = await getSessionUserId();
  await trackServer(parsed.data.name, userId, parsed.data.props, userId ? null : anon);
  // eski e'lonlarni yangi qoidalar bilan tekshirish — javobdan keyin, cheklangan tezlikda (moderation/sweep-trigger.ts)
  sweepSoon();
  // yangi tasdiqlangan e'lonlar Telegram kanalga — javobdan keyin, daqiqasiga ko'pi bilan bir marta
  autopostSoon();
  const res = new NextResponse(null, { status: 204 });
  if (!existing) res.cookies.set(COOKIE, anon, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: request.nextUrl.protocol === "https:" });
  return res;
}
