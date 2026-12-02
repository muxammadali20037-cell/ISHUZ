import "server-only";

import { createPublicClient } from "@/lib/supabase/public";
import { professionByTypo } from "@/features/find/queries";
import { countVacancies } from "./queries";
import type { JobsSearchParams } from "./search-params";
import { otherScript } from "./text-fallback-core";

/**
 * /jobs matnli qidiruvi bo'sh chiqqanda (audit, 2026-12-02): ega "qidiruv qulay bo'lsin" — prod'da "psixolog" yozilganda
 * «Психолог» vakansiyasi, "oshpas" (xato) yozilganda «Oshpaz» topilmasdi. Ikki urinish, faqat natija bo'lsa qo'llanadi:
 *  1) kasb — imlo xatosi bilan ham, kirill/lotinda ham (chat qidiruvidagi indeks): "oshpas" → Oshpaz yo'nalishi;
 *  2) so'zning ikkinchi yozuvi: "psixolog" ↔ "психолог".
 * Natija — yangi qidiruv parametrlari (`from` — foydalanuvchi yozgani: "tushundim" qatori va "Aynan shu so'z bilan" havolasi).
 */
export async function jobsTextFallback(params: JobsSearchParams): Promise<JobsSearchParams | null> {
  const q = params.q.trim();
  if (!q || params.exact || params.profession || params.page !== 1) return null;
  const from = params.from || q;

  const nodeId = await professionByTypo(q).catch(() => null);
  if (nodeId) {
    const { data: node } = await createPublicClient().from("profession_nodes").select("slug, category:categories(slug)").eq("id", nodeId).maybeSingle();
    const category = (node?.category as { slug: string } | null)?.slug ?? null;
    if (node?.slug && (!params.category || params.category === category)) {
      const next: JobsSearchParams = { ...params, q: "", profession: node.slug, category: category ?? params.category, subcategory: null, page: 1, from, exact: false };
      if ((await countVacancies(next)) > 0) return next;
    }
  }

  const alt = otherScript(q);
  if (alt) {
    const next: JobsSearchParams = { ...params, q: alt, page: 1, from, exact: false };
    if ((await countVacancies(next)) > 0) return next;
  }
  return null;
}
