"use client";

import { CreditCard } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { InAppNote, requestPayment } from "@/features/billing/components/payment-dialog";
import { usePurchaseLock } from "@/lib/use-purchase-lock";

/** "E'lonlarim"dagi kichik amal tugmalari (ega, 2026-11-17: "juda katta, tushunarsiz — soddalashtir") */
const COMPACT = "h-10 gap-1.5 rounded-xl px-3 text-sm font-semibold";

/** To'lov kutilayotgan e'lon: to'lash (Android ilovada — neytral izoh) */
export function PayButton({ purpose, targetId, compact = false }: { purpose: "worker_listing" | "vacancy_publish"; targetId: string; compact?: boolean }) {
  const { t } = useT();
  const inApp = usePurchaseLock() !== null;
  if (inApp) return <InAppNote />;
  return (
    <Button type="button" className={compact ? COMPACT : "h-auto min-h-12 max-w-full whitespace-normal px-4 py-2 text-base"} onClick={() => requestPayment({ purpose, targetId })}>
      <CreditCard className={compact ? "size-4" : "size-5"} aria-hidden /> {t("easy.cabinet.pay")}
    </Button>
  );
}
