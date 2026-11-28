import "server-only";

import type { createClient } from "@/lib/supabase/server";
import { isMissingRelation } from "@/features/saved/missing";
import { safeReceiptUrl } from "./fiscal";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Fiskal chek (Payme SetFiscalData, 0095): to'lov yoki qaytarish cheki. `url` — faqat ro'yxatdan o'tgan va soliq.uz havolasi bo'lsa */
export interface Receipt {
  type: "PERFORM" | "CANCEL";
  url: string | null;
  /** OFD ro'yxatdan o'tkazdi (status_code 0) */
  ok: boolean;
  /** xato bo'lsa — sababi (faqat admin ko'radi) */
  message: string | null;
}

/**
 * To'lovlar cheklari (RLS: egasi yoki settings.manage admin). 0095 bazada hali yo'q bo'lsa yoki xato — bo'sh (sahifa ishlayveradi).
 * Tartib: avval to'lov cheki, keyin qaytarish cheki.
 */
export async function loadReceipts(supabase: Supabase, paymentIds: string[]): Promise<Map<string, Receipt[]>> {
  const out = new Map<string, Receipt[]>();
  if (!paymentIds.length) return out;
  const { data, error, status } = await supabase
    .from("payment_receipts")
    .select("payment_id, type, status_code, qr_code_url, message")
    .in("payment_id", paymentIds.slice(0, 500));
  if (error) {
    if (!isMissingRelation(error, status)) console.error("[billing] payment_receipts", error.message);
    return out;
  }
  for (const r of data ?? []) {
    if (r.type !== "PERFORM" && r.type !== "CANCEL") continue;
    const ok = r.status_code === 0;
    const list = out.get(r.payment_id) ?? [];
    list.push({ type: r.type, url: ok ? safeReceiptUrl(r.qr_code_url) : null, ok, message: r.message });
    out.set(r.payment_id, list.sort((a, b) => (a.type === b.type ? 0 : a.type === "PERFORM" ? -1 : 1)));
  }
  return out;
}
