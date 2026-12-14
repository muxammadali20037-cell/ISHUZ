"use client";

import { Suspense, lazy, useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { TOUR_COOKIE, tourSeen, type TourPanel } from "@/features/tour/steps";

/*
 * Tanishtiruv (app-tour, ~7 KB) har sahifaga yuklanmasin (2026-12-03, tezlik): faqat u chiqishi mumkin bo'lgan holatda —
 * bosh sahifa va shu panel uchun hali ko'rilmagan, yoki "?tour=1" (yordam sahifasidan). Qolgan shartlarni AppTour o'zi tekshiradi.
 */
const AppTour = lazy(() => import("./app-tour").then((m) => ({ default: m.AppTour })));

const noSubscribe = () => () => {};
function subscribePanel(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-panel"] });
  return () => mo.disconnect();
}
const getPanel = (): TourPanel => (document.documentElement.dataset.panel === "employer" ? "employer" : "worker");
const getServerPanel = (): TourPanel => "worker";

function readState(): string {
  const row = document.cookie.split("; ").find((c) => c.startsWith(`${TOUR_COOKIE}=`));
  const cookie = row ? decodeURIComponent(row.slice(TOUR_COOKIE.length + 1)) : "";
  const forced = new URLSearchParams(window.location.search).get("tour") === "1";
  return `${forced ? 1 : 0}|${cookie}`;
}

export function AppTourGate() {
  const pathname = usePathname();
  const panel = useSyncExternalStore(subscribePanel, getPanel, getServerPanel);
  // serverda va jonlanishda — null (hech narsa), keyin brauzer holati
  const state = useSyncExternalStore(noSubscribe, readState, () => null);
  // bir marta kerak bo'lsa — joyida qoladi (tanishtiruv tugaguncha cookie o'zgarsa ham uzilmaydi)
  const [loaded, setLoaded] = useState(false);
  let need = false;
  if (state !== null) {
    const forced = state.startsWith("1|");
    const cookie = state.slice(2);
    need = (pathname === "/" && (forced || !tourSeen(cookie, panel))) || (pathname === "/chat" && forced);
  }
  if (need && !loaded) setLoaded(true);
  // tanishuv chiqishi kutilmoqda (kodi hali yuklanmoqda) — kanal taklifi uning oldidan chiqib qolmasin (channel-prompt.tsx);
  // AppTour boshlamasa yoki sahifadan chiqilsa — o'zi olib tashlaydi
  useEffect(() => {
    if (need && !document.documentElement.dataset.tour) document.documentElement.dataset.tour = "pending";
  }, [need]);
  if (!loaded && !need) return null;
  return (
    <Suspense fallback={null}>
      <AppTour />
    </Suspense>
  );
}
