import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// VAQTINCHALIK: Vercel (fra1) serveridan ishapi.mehnat.uz ochiladimi — tekshiruv. Merge qilinmaydi.
async function probe(url: string) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { headers: { accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(20000) });
    const text = await r.text();
    let items: number | null = null;
    let perPage: number | null = null;
    try {
      const j = JSON.parse(text);
      items = Array.isArray(j?.data?.data) ? j.data.data.length : null;
      perPage = j?.data?.per_page ?? null;
    } catch {}
    return { status: r.status, ms: Date.now() - t0, bytes: text.length, items, perPage };
  } catch (e) {
    return { error: String(e), ms: Date.now() - t0 };
  }
}

export async function GET() {
  const base = "https://ishapi.mehnat.uz/api/v1/vacancies?kodp_keys=[]&pagination_type=simplePaginate&sort_key=created_at&is_reserved=0&for_students=0";
  const out = {
    p5: await probe(`${base}&per_page=5&page=1`),
    p100: await probe(`${base}&per_page=100&page=1`),
    p500: await probe(`${base}&per_page=500&page=2`),
    regions: await probe("https://ishapi.mehnat.uz/api/v1/resources/regions"),
  };
  return NextResponse.json(out);
}
