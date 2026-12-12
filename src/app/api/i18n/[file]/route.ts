import { NextResponse } from "next/server";
import { clientMessages } from "@/lib/i18n/translate";
import { parseClientDictFile } from "@/lib/i18n/client-dict";

export const runtime = "nodejs";

/**
 * Brauzer lug'ati: GET /api/i18n/<til>-<versiya>.json (sahifa <head>'ida oldindan yuklanadi, I18nRoot o'qiydi).
 * Versiya joriy bo'lsa — bir yilga o'zgarmas kesh (brauzer va CDN); eski versiya (yangilanishdan oldin ochilgan sahifa) —
 * joriy lug'at, qisqa kesh bilan. Ochiq matnlar, maxfiy ma'lumot yo'q; proxy (sessiya) bu yo'lda ishlamaydi.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const parsed = parseClientDictFile((await ctx.params).file);
  if (!parsed) return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  return NextResponse.json(clientMessages(parsed.locale, { full: parsed.full }), {
    headers: {
      "Cache-Control": parsed.current ? "public, max-age=31536000, s-maxage=31536000, immutable" : "public, max-age=60, s-maxage=60",
      "X-Robots-Tag": "noindex",
    },
  });
}
