"use client";

import { Suspense, lazy, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type { CheckoutPurpose } from "../types";

/** upgrade — faol e'lonni kuchaytirish (Tezkor/Maksimal: muddat, TOP, AI PRO), 0080 */
export type PaymentRequest = { purpose: CheckoutPurpose; targetId: string | null; upgrade?: boolean };

/*
 * To'lov oynasi: istalgan joydan requestPayment({...}), oyna (PaymentDialogHost) providers'da bitta. Oynaning o'zi
 * (Radix oyna, narxlar, Payme/Click, hamyon) birinchi so'rovda yuklanadi — har sahifaga emas (2026-12-03, tezlik).
 */
const loadSheet = () => import("./payment-sheet");
const PaymentSheet = lazy(loadSheet);

const listeners = new Set<(r: PaymentRequest) => void>();
export function requestPayment(r: PaymentRequest) {
  void loadSheet().catch(() => {});
  listeners.forEach((fn) => fn(r));
}

export function PaymentDialogHost() {
  const [req, setReq] = useState<PaymentRequest | null>(null);
  // bir marta ochilgach — joyida qoladi (yopilish animatsiyasi uchun)
  const [used, setUsed] = useState(false);
  useEffect(() => {
    const fn = (r: PaymentRequest) => {
      setUsed(true);
      setReq(r);
    };
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
  if (!used) return null;
  return (
    <Suspense
      fallback={
        req ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" role="status" aria-live="polite" data-payment-loading>
            <Loader2 className="size-7 animate-spin text-background" aria-hidden />
          </div>
        ) : null
      }
    >
      <PaymentSheet req={req} onClose={() => setReq(null)} />
    </Suspense>
  );
}
