"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { track } from "./client";
import { captureLanding } from "./landing";

/**
 * Yengil voronka kuzatuvi: bosh sahifa ko'rildi; [data-track] bosildi (yo'nalish tanlash);
 * tel: yoki [data-contact] havolasi bosildi (aloqa — bu ishga olish EMAS). Admin panelda ishlamaydi.
 * Birinchi ochilishda — trafik manbasi (landing.ts).
 */
export function AnalyticsListener() {
  const pathname = usePathname();
  useEffect(() => {
    captureLanding();
  }, []);
  useEffect(() => {
    // asosiy ekran: mehmonda "/", kirganda — chat ("/" o'zi /chat ga olib boradi, 2026-11-20) — voronka boshi ikkalasida
    if (pathname === "/" || pathname === "/chat") track("home_view");
  }, [pathname]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (!el || window.location.pathname.startsWith("/admin")) return;
      const marked = el.closest<HTMLElement>("[data-track]");
      if (marked?.dataset.track) track(marked.dataset.track, marked.dataset.trackTo ? { to: marked.dataset.trackTo } : undefined);
      // aloqa: telefon yoki [data-contact] (vakansiya/ishchi sahifasidagi Telegram tugmasi) — bu ishga olish EMAS, faqat
      // aloqa niyati. Footer'dagi bot havolasi kabi umumiy t.me havolalar hisoblanmaydi.
      const contact = el.closest<HTMLAnchorElement>('a[href^="tel:"], a[data-contact]');
      if (contact) {
        const channel = contact.dataset.contact ?? "phone";
        track("contact_click", { page: window.location.pathname.split("/")[1] || "home", channel });
      }
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
