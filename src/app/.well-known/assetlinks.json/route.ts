import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";
import { assetLinks, parseFingerprints } from "@/lib/asset-links";

/**
 * Digital Asset Links: Google Play'dagi Android ilova (Trusted Web Activity) shu sayt bilan bog'lanadi
 * va brauzer paneli ko'rinmaydi. Barmoq izlari Play Console → App integrity → App signing dan olinadi.
 * Havolalar ilovada emas, brauzerda ochiladi — sababi va qoida `src/lib/asset-links.ts` da.
 */
export function GET() {
  const { ANDROID_PACKAGE_NAME, ANDROID_SHA256_CERT_FINGERPRINTS } = getServerEnv();
  const body = assetLinks(ANDROID_PACKAGE_NAME, parseFingerprints(ANDROID_SHA256_CERT_FINGERPRINTS));
  return NextResponse.json(body, { headers: { "cache-control": "public, max-age=3600" } });
}
