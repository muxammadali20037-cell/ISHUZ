"use client";

import { useT } from "@/lib/i18n/client";
import { Dialog, Sheet } from "@/components/ui/dialog";
import { CheckoutPanel } from "./checkout-panel";
import type { PaymentRequest } from "./payment-host";

const TITLES = {
  vacancy_publish: "billing.vacancy_title",
  worker_listing: "billing.listing_title",
  worker_promotion: "billing.promotion_title",
  ai_alerts: "saved.ai_alerts.pro",
  contact_unlock: "billing.contact_title",
} as const;

/** To'lov oynasi (oyna, narxlar, Payme/Click, hamyon) — payment-host uni birinchi so'rovda yuklaydi */
export default function PaymentSheet({ req, onClose }: { req: PaymentRequest | null; onClose: () => void }) {
  const { t } = useT();
  return (
    <Dialog open={!!req} onOpenChange={(o) => !o && onClose()}>
      {req ? (
        <Sheet title={req.upgrade ? t("billing.tiers.upgrade_sheet_title") : t(TITLES[req.purpose])}>
          <div className="px-5 pb-6">
            <CheckoutPanel purpose={req.purpose} targetId={req.targetId} variant="sheet" upgrade={req.upgrade} onDone={onClose} />
          </div>
        </Sheet>
      ) : null}
    </Dialog>
  );
}
