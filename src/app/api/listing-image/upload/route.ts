import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/features/auth/session";
import { allowRate } from "@/lib/rate-limit";
import { rejectCrossSiteUpload } from "@/lib/security/guard";
import { clientIp, ipBucket, subjectHash } from "@/lib/security/request";
import { IMAGE_MAX_BYTES } from "@/lib/security/image-reencode";
import { uploadDraftImage } from "@/features/listing-image/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** AI rasm tekshiruvi bilan — bir necha soniya */
export const maxDuration = 60;

const fields = z.object({ entity: z.enum(["vacancy", "worker", "master"]), draft: z.uuid() });
const MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * POST /api/listing-image/upload (multipart: entity, draft, file) — «O'z rasmingizni yuklash» (ega, 2026-12-16): e'lon
 * rasmi sifatida egasining o'z surati, joylashdan oldin qoralamaga. Javob: { ok, url } yoki { ok: false, error }.
 * Faqat kirgan (bloklanmagan) foydalanuvchi; IP bo'yicha soatiga 30, foydalanuvchiga 20 ta.
 */
export async function POST(req: NextRequest) {
  const unsafe = rejectCrossSiteUpload(req);
  if (unsafe) return unsafe;
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false, error: "not_authenticated" }, { status: 401 });
  if (session.profile.is_blocked) return NextResponse.json({ ok: false, error: "blocked" }, { status: 403 });
  // hajm — formani o'qishdan oldin (katta fayl xotirani to'ldirmasin)
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > IMAGE_MAX_BYTES + 64 * 1024) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });

  const form = await req.formData().catch(() => null);
  const parsed = fields.safeParse({ entity: form?.get("entity"), draft: form?.get("draft") });
  const file = form?.get("file");
  if (!parsed.success || !(file instanceof Blob)) return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  if (file.size > IMAGE_MAX_BYTES) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  if (!MIME.has(file.type)) return NextResponse.json({ ok: false, error: "bad_image" }, { status: 415 });

  const ipHash = subjectHash("ip", ipBucket(clientIp(req.headers)));
  const allowed = (await allowRate(`listing-image-upload:ip:${ipHash}`, 30, 3600)) && (await allowRate(`listing-image-upload:user:${session.userId}`, 20, 3600));
  if (!allowed) return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });

  const res = await uploadDraftImage(parsed.data.entity, parsed.data.draft, session.userId, Buffer.from(await file.arrayBuffer()), file.type);
  const status = res.ok ? 200 : res.error === "forbidden" ? 403 : res.error === "not_configured" ? 503 : 200;
  return NextResponse.json(res, { status, headers: { "Cache-Control": "no-store" } });
}
