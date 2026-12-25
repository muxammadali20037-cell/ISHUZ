"use client";

import { Suspense, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { modeOfFind, type AppMode } from "@/features/mode/mode";
import { chooseMode } from "@/features/mode/actions";
import { callAction } from "@/lib/action-call";
import { toast } from "@/components/ui/toast";
import { announceRoleSwitch } from "@/components/shared/role-switch-splash";
import type { HomeData } from "../home";
import { HOME_WIDTH, vacancyHref } from "../links";
import { HomeStart, type HomeActions } from "./home-start";
import { Latest } from "./card-list";
import type { HeroImage } from "../hero";

/*
 * Bosh sahifa ("/") — alohida fayl (2026-12-03, tezlik): avval start-chat.tsx ichida edi va bosh sahifa butun suhbat kodini
 * (savol-javob, e'lon berish, to'lov oynasi, rasm yaratish) yuklardi. Endi faqat bosh ekran va eng yangi e'lonlar.
 */

/**
 * "/" — Bosh sahifa (ega, 2026-11-23: pastki menyuga "Bosh sahifa" qo'shildi): faqat bosh ekran — suhbat bu yerda ochilmaydi.
 * Qidiruv, "Ish qidiryapman" / "Ishchi qidiryapman" va "E'lon berish" — "Qidiruv" (/chat) bo'limida yangi suhbat bo'lib
 * davom etadi (?from=home). Shunda "Bosh sahifa" har doim bosh ekranni, "Qidiruv" esa oxirgi suhbatni ochadi.
 */
export function StartHome({
  mode,
  home,
  introSeen = false,
  heroImages = [],
  govTotal = 0,
}: {
  mode: AppMode | null;
  home: HomeData;
  introSeen?: boolean;
  /** tepadagi blok fonidagi va kartochkalaridagi kasb rasmlari (hero.ts) */
  heroImages?: HeroImage[];
  /** davlat bazasidagi (ish.mehnat.uz) faol vakansiyalar soni — kartochkalar qatorida alohida panel */
  govTotal?: number;
}) {
  const router = useRouter();
  const { t } = useT();
  const [going, setGoing] = useState(false);
  const [switching, startSwitch] = useTransition();
  const [starting, setStarting] = useState<"jobs" | "workers" | null>(null);
  const go = (params: Record<string, string>) => {
    setGoing(true);
    router.push(`/chat?${new URLSearchParams({ ...params, from: "home" })}`);
  };
  const act: HomeActions = {
    pending: going || switching,
    starting: going || switching ? starting : null,
    find: (q, place) => {
      const text = q.replace(/\s+/g, " ").trim();
      // matn bo'sh — tanlangan hudud bilan "ish/ishchi qidiryapman" ketma-ketligi (kasb so'raladi)
      go(text ? { q: text, region: place.value } : { start: home.mode, region: place.value });
    },
    /*
     * «Ish qidiryapman» / «Menga ishchi kerak» — bitta bosishda o'sha bo'lim ro'yxati (ega, 2026-12-15: «bitta bosishda
     * ochilsin»; avval boshqa rolda faqat rol o'zgarib bosh sahifada qolardi va ro'yxat uchun yana bosish kerak edi).
     * Boshqa rol — avval rejim yoziladi (Profildagi rol almashtirishdek, "Siz … paneliga o'tdingiz" — ekranni to'smaydi),
     * keyin ro'yxat; o'zi turgan rol — darhol ro'yxat. Kasb so'raydigan suhbat — "Qidiruv" (/chat) bo'limida.
     */
    start: (role) => {
      const target = modeOfFind(role);
      // 2026-12-19 (ega: «hamma ishchilarni ko'rsatmasin, o'zim qidirganini ko'rsatsin»): ro'yxat emas — «Qidiruv»:
      // «Qanday ishchi kerak?» savoli, yozilgani bo'yicha natija, topilmasa — «E'lon joylash»
      const open = () => go({ start: role });
      setStarting(role);
      if (mode === target) {
        open();
        return;
      }
      startSwitch(async () => {
        const res = await callAction(() => chooseMode(target));
        if (!res.ok) {
          const known = ["network", "offline", "timeout"].includes(res.error ?? "");
          toast.error(t(`common.errors.${known ? res.error : "generic"}`));
          return;
        }
        announceRoleSwitch(target);
        open();
      });
    },
    // ish beruvchi — to'g'ri vakansiya yordamchisiga; ish izlovchi — "Qidiruv"da o'z e'loni (kimligi so'ralmaydi);
    // rol tanlanmagan — ikkala variant
    post: () => {
      if (mode !== "employer") return go({ post: "offer" });
      setGoing(true);
      router.push(vacancyHref());
    },
    /*
     * Kartadagi «E'lon berish» / «Vakansiya joylash» (ega, 2026-12-15): o'sha yo'nalishda — kerak bo'lsa avval rol o'sha
     * yo'nalishga o'tadi (kimligi so'ralmaydi), keyin ish izlovchi — «Qidiruv»da o'zi haqida e'lon, ish beruvchi — vakansiya
     * yordamchisi.
     */
    postFor: (role) => {
      const target = modeOfFind(role);
      const open = () => {
        setGoing(true);
        if (role === "workers") router.push(vacancyHref());
        else router.push(`/chat?${new URLSearchParams({ post: "offer", from: "home" })}`);
      };
      if (mode === target) return open();
      setStarting(role);
      startSwitch(async () => {
        const res = await callAction(() => chooseMode(target));
        if (!res.ok) {
          const known = ["network", "offline", "timeout"].includes(res.error ?? "");
          toast.error(t(`common.errors.${known ? res.error : "generic"}`));
          return;
        }
        open();
      });
    },
  };
  return (
    <>
      {/* balandlik ekranga bog'lanmagan (yozish maydoni yo'q): mazmundan keyin darhol pastki qism, pastki menyu uni to'smaydi */}
      <div className={cn(HOME_WIDTH, "flex flex-col")} data-start-chat data-start-home data-chat-mode={mode ?? "guest"}>
        <HomeStart
          act={act}
          mode={home.mode}
          role={mode}
          places={home.places}
          place={home.place}
          action="/chat"
          introSeen={introSeen}
          postFree={home.postFree}
          hero={{ images: heroImages, latest: home.latest, govTotal }}
          latest={
            <Suspense fallback={null}>
              <Latest promise={home.latest} />
            </Suspense>
          }
        />
      </div>
    </>
  );
}
