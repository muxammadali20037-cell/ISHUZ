import { getServerEnv } from "@/lib/env";
import { validIndexNowKey } from "@/features/search-ping/core";

export const dynamic = "force-dynamic";

/** IndexNow kalit fayli (keyLocation): qidiruv tizimi shu manzildagi matn kalitga tengligini tekshiradi. Kalit ommaviy */
export function GET() {
  const key = getServerEnv().INDEXNOW_KEY;
  if (!validIndexNowKey(key)) return new Response("Not found", { status: 404 });
  return new Response(key, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
