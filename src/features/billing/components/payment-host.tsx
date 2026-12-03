"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { Dialog, Sheet } from "@/components/ui/dialog";
import type { CheckoutPurpose } from "../types";

/** upgrade — faol e'lonni kuchaytirish (Tezkor/Maksimal: muddat, TOP, AI PRO), 0080 */
export type PaymentRequest = { purpose: CheckoutPurpose; targetId: string | null; upgrade?: boolean };

/*
 * To'lov oynasi: istalgan joydan requestPayment({...}), oyna (PaymentDialogHost) providers'da bitta. To'lov paneli (narxlar,
 * Payme/Click, hamyon) kodi faqat oyna ochilganda yuklanadi — avval har sahifaga yuklanardi (2026-12-03, tezlik).
 */
const loadPanel = () => import("./checkout-panel").then((m) => m.CheckoutPanel);
const CheckoutPanel = dynamic(loadPanel, {
  ssr: false,
  loading: () => (
    <div className="flex justify-center py-10" role="status" aria-live="polite" data-payment-loading>
      <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden />
    </div>
  ),
});

const listeners = new Set<(r: PaymentRequest) => void>();
export function requestPayment(r: PaymentRequest) {
  void loadPanel().catch(() => {});
  listeners.forEach((fn) => fn(r));
}

const TITLES = {
  vacancy_publish: "billing.vacancy_title",
  worker_listing: "billing.listing_title",
  worker_promotion: "billing.promotion_title",
  ai_alerts: "saved.ai_alerts.pro",
  contact_unlock: "billing.contact_title",
} as const;

export function PaymentDialogHost() {
  const { t } = useT();
  const [req, setReq] = useState<PaymentRequest | null>(null);
  useEffect(() => {
    const fn = (r: PaymentRequest) => setReq(r);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
  const done = () => setReq(null);
  return (
    <Dialog open={!!req} onOpenChange={(o) => !o && done()}>
      {req ? (
        <Sheet title={req.upgrade ? t("billing.tiers.upgrade_sheet_title") : t(TITLES[req.purpose])}>
          <div className="px-5 pb-6">
            <CheckoutPanel purpose={req.purpose} targetId={req.targetId} variant="sheet" upgrade={req.upgrade} onDone={done} />
          </div>
        </Sheet>
      ) : null}
    </Dialog>
  );
}
