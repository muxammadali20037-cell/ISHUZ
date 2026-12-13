"use client";

import { Suspense, useEffect, useLayoutEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { BareSkeleton, PageSkeleton } from "./page-skeleton";
import { setPendingPath } from "./nav-pending";
import { NavPreview, setNavPreview } from "./nav-preview";
import { VACANCY_WARM_PARAM, parseNavPreview, type NavPreviewData } from "./nav-preview-data";

/**
 * Havola bosilgan zahoti yangi ekran (ega, 2026-11-16: "tugma bosilgach keyingi oynaga o'tishi sekin — tepada ko'k chiziq
 * kutib turadi, umuman yoqmayapti"):
 *  - boshqa sahifaga — eski sahifa ko'rinib turmaydi: kontent o'rnida darhol yangi sahifaning skeleti (menyu va yuqori panel
 *    joyida qoladi), pastki menyuda bosilgan bo'lim darhol belgilanadi; server javobi kelishi bilan haqiqiy sahifa almashadi.
 *    Qatlam bosishning o'zida chiziladi va yumshoq xiralashib chiqadi; sahifa oldindan yuklangan bo'lsa (Next prefetch,
 *    loading.tsx) — bir zumda haqiqiy sahifa ochiladi (u ham yumshoq paydo bo'ladi — AppFrame .route-in);
 *  - o'sha sahifaning o'zida (filtr, sahifa raqami) — kontent qoladi, faqat ingichka chiziq (kechiksa).
 * Qatlam bosishni to'smaydi (pointer-events: none); 10 s da o'zi yo'qoladi (tarmoq uzilsa, o'tish bekor qilinsa).
 * loading.tsx'dan farqli: sahifaning HTTP holatiga (404, yo'naltirish) ta'sir qilmaydi.
 */

// menyusiz to'liq ekranlar (kirish, birinchi ochilish) — butun ekran skeleti
const BARE = ["/start", "/auth", "/ai"];
const isBare = (p: string) => BARE.some((b) => p === b || p.startsWith(b + "/"));

interface Pending {
  from: string;
  to: string;
  same: boolean;
  n: number;
  /** kontent maydoni (sarlavha va pastki menyu orasi) — bosilgan paytdagi o'lcham */
  rect: { top: number; left: number; right: number; bottom: number };
  /** e'lon yoki ishchi kartasi bosildi — skelet o'rniga kartadagi ma'lumot bilan sahifa (nav-preview.tsx) */
  preview: NavPreviewData | null;
}

function contentRect(): Pending["rect"] {
  const vw = window.innerWidth, vh = window.innerHeight;
  const header = document.querySelector("body header");
  const main = document.querySelector("main");
  const nav = document.querySelector("nav.bottom-nav");
  const hb = header ? header.getBoundingClientRect().bottom : 0;
  const mr = main ? main.getBoundingClientRect() : null;
  const nb = nav && getComputedStyle(nav).display !== "none" ? nav.getBoundingClientRect().top : vh;
  return { top: Math.max(0, Math.min(hb, vh)), left: Math.max(0, mr?.left ?? 0), right: Math.max(0, vw - (mr?.right ?? vw)), bottom: Math.max(0, vh - nb) };
}

/*
 * E'lon, ishchi va nomzod sahifalarining JS bo'laklari sessiyada (har biri) bir marta oldindan (2026-12-04 o'lchov: birinchi ochishda
 * ular server javobidan keyin yuklanardi). Ro'yxatdagi kartalar oldindan yuklanmaydi (varaqlash silliq qolsin, 2026-12-03) —
 * sahifa tinchiganda faqat BITTA sahifa, ko'rishlar soniga qo'shilmaydigan belgi bilan. Internetni tejash rejimi va 2G da — yo'q.
 */
const WARM_TARGETS = ["/jobs/", "/listing/", "/workers/"] as const;
const warmed = new Set<string>();

function useWarmDetailRoutes(pathname: string) {
  const router = useRouter();
  useEffect(() => {
    if (warmed.size === WARM_TARGETS.length) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? "")) return;
    let idle = 0;
    const timer = window.setTimeout(() => {
      const run = () => {
        for (const prefix of WARM_TARGETS) {
          if (warmed.has(prefix)) continue;
          const a = document.querySelector<HTMLAnchorElement>(`main a[href^='${prefix}'][data-preview]`);
          if (!a) continue;
          warmed.add(prefix);
          const u = new URL(a.href);
          u.searchParams.set(VACANCY_WARM_PARAM, "1");
          // "full": sahifaning o'zi ham (aks holda faqat yuklanish qobig'i keladi va sahifa bo'laklari bosilganda yuklanardi)
          router.prefetch(u.pathname + u.search, { kind: "full" as PrefetchKind });
        }
      };
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(run, { timeout: 3000 });
      else run();
    }, 2000);
    return () => {
      window.clearTimeout(timer);
      if (idle) window.cancelIdleCallback(idle);
    };
  }, [pathname, router]);
}

function NavProgressBar() {
  const pathname = usePathname();
  const url = `${pathname}?${useSearchParams().toString()}`;
  useWarmDetailRoutes(pathname);
  const [pending, setPending] = useState<Pending | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let hideTimer = 0, showTimer = 0;
    const clear = () => {
      window.clearTimeout(hideTimer);
      window.clearTimeout(showTimer);
      setPending(null);
      setShown(false);
      setPendingPath(null);
    };
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as Element | null;
      const a = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      // data-no-progress — havola sahifani almashtirmaydi (masalan, tanishtiruv slaydi shu joyda almashinadi)
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.hasAttribute("data-no-progress")) return;
      // havola ichidagi tugma (masalan, kartadagi "Saqlash") — o'tish emas
      const control = target?.closest?.("button, input, select, textarea, label, [role='button']");
      if (control && a.contains(control) && control !== a) return;
      const to = new URL(a.href, window.location.href);
      if (to.origin !== window.location.origin) return;
      // fayl va API (PDF, rasm) — sahifa emas
      if (/^\/(api|_next)\//.test(to.pathname) || /\.[a-z0-9]{2,5}$/i.test(to.pathname)) return;
      if (to.pathname === window.location.pathname && to.search === window.location.search) return;
      const from = `${window.location.pathname}?${new URLSearchParams(window.location.search).toString()}`;
      const same = to.pathname === window.location.pathname;
      // e'lon/ishchi kartasi: lavozim, maosh, ism — darhol sahifadagi o'rnida (server javobini kutmasdan)
      const preview = same ? null : parseNavPreview(a.getAttribute("data-preview"), to.pathname);
      setNavPreview(preview ? to.pathname : null, preview);
      // Qatlam va pastki menyu belgisi — havolaning o'z bosishi (Link → router.push → server so'rovi) ishlagandan KEYIN, lekin
      // o'sha bosishning ichida (bir kadr ham kechikmaydi): avval qatlam chizilib, so'rov 4× sekin telefonda ~50 ms kech ketardi
      // (2026-12-04 o'lchov). window'dagi oddiy (bubble) tinglovchi React ildizidagi Link onClick'dan keyin chaqiriladi; biror
      // tugma tarqalishni to'xtatsa — keyingi vazifada (setTimeout 0) baribir chiziladi.
      let applied = false;
      const apply = () => {
        if (applied) return;
        applied = true;
        window.removeEventListener("click", apply);
        window.clearTimeout(fallback);
        setPending((p) => ({ from, to: to.pathname, same, n: (p?.n ?? 0) + 1, rect: contentRect(), preview }));
        // boshqa sahifa — qatlam shu bosishning o'zida (avtodrom12 uslubi, ega 2026-12-04: "silliq va tez"): taymer kutilmaydi —
        // protsessor band bo'lsa taymer kechikib, barmoq qo'yilgandan keyin ~0.3 s hech narsa o'zgarmay turardi. Qatlam yumshoq
        // xiralashib chiqadi (CSS), sahifa tez kelsa — yangi kontent ustidan ochiladi (AppFrame .route-in), miltillash yo'q.
        // O'sha sahifa (filtr) — kontent qoladi, ingichka chiziq faqat kechiksa
        // pastki menyu bo'limi (data-tab-slide, tab-motion.ts): sahifa yonga suriladi, ko'k belgi yangi bo'limga ko'chadi —
        // oldindan yuklangan bo'lim bir zumda keladi, skelet qatlami va oldindan belgilash o'sha harakatni buzardi (avval xiralashib
        // skelet, keyin eski sahifa qayta paydo bo'lib surilardi). Javob 250 ms dan kechiksa — avvalgidek qatlam va belgi
        const slide = a.hasAttribute("data-tab-slide");
        setShown(!same && !slide);
        // so'rov qismi bilan: /search?mode=workers — "Ishchilar", /search?mode=jobs — "Ishlar" (pastki menyu darhol belgilaydi)
        if (!same && !slide) setPendingPath(to.pathname + to.search);
        window.clearTimeout(showTimer);
        window.clearTimeout(hideTimer);
        if (same) showTimer = window.setTimeout(() => setShown(true), 220);
        else if (slide)
          showTimer = window.setTimeout(() => {
            if (window.location.pathname === to.pathname) return; // allaqachon yetib keldi
            setShown(true);
            setPendingPath(to.pathname + to.search);
          }, 250);
        hideTimer = window.setTimeout(clear, 10000);
      };
      window.addEventListener("click", apply);
      const fallback = window.setTimeout(apply, 0);
    };
    // capture: Link o'z onClick'ida preventDefault qiladi — undan oldin ushlaymiz
    document.addEventListener("click", onClick, true);
    // orqaga/oldinga — bosilgan karta ma'lumoti endi tegishli emas (sahifa keshdan yoki serverdan, oddiy animatsiya bilan)
    const onPop = () => {
      setNavPreview(null, null);
      clear();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
      window.clearTimeout(hideTimer);
      window.clearTimeout(showTimer);
    };
  }, []);

  // yangi manzil ochildi — qatlam va belgi olib tashlanadi (bir kadr ham eski sahifa ustida qolmasin)
  const arrived = !!pending && pending.from !== url;
  useLayoutEffect(() => {
    if (arrived) setPendingPath(null);
  }, [arrived]);

  const loading = !!pending && !arrived;
  const overlay = loading && shown && !pending.same;
  return (
    <>
      <div className="nav-progress" data-state={!pending?.same ? "idle" : loading ? (shown ? "loading" : "idle") : "done"} aria-hidden>
        {pending?.same && (shown || arrived) ? <span key={pending.n} /> : null}
      </div>
      {overlay ? (
        isBare(pending.to) ? (
          <div className="nav-instant nav-instant-full" data-nav-instant aria-hidden>
            <BareSkeleton />
          </div>
        ) : (
          <div className="nav-instant" style={pending.rect} data-nav-instant aria-hidden>
            {pending.preview ? <NavPreview data={pending.preview} /> : <PageSkeleton />}
          </div>
        )
      ) : null}
    </>
  );
}

export function NavProgress() {
  return (
    <Suspense fallback={null}>
      <NavProgressBar />
    </Suspense>
  );
}
