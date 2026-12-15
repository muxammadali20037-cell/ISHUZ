"use client";

import { Suspense, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { modeOfFind, type AppMode } from "@/features/mode/mode";
import { chooseMode } from "@/features/mode/actions";
import { EMPTY_FIND, findHref } from "@/features/find/params";
import { callAction } from "@/lib/action-call";
import { toast } from "@/components/ui/toast";
import { announceRoleSwitch } from "@/components/shared/role-switch-splash";
import type { HomeData } from "../home";
import { HOME_WIDTH, vacancyHref } from "../links";
import { HomeStart, type HomeActions } from "./home-start";
import { Latest } from "./card-list";

/*
 * Bosh sahifa ("/") — alohida fayl (2026-12-03, tezlik): avval start-chat.tsx ichida edi va bosh sahifa butun suhbat kodini
 * (savol-javob, e'lon berish, to'lov oynasi, rasm yaratish) yuklardi. Endi faqat bosh ekran va eng yangi e'lonlar.
 */

/**
 * "/" — Bosh sahifa (ega, 2026-11-23: pastki menyuga "Bosh sahifa" qo'shildi): faqat bosh ekran — suhbat bu yerda ochilmaydi.
 * Qidiruv, "Ish qidiryapman" / "Ishchi qidiryapman" va "E'lon berish" — "Qidiruv" (/chat) bo'limida yangi suhbat bo'lib
 * davom etadi (?from=home). Shunda "Bosh sahifa" har doim bosh ekranni, "Qidiruv" esa oxirgi suhbatni ochadi.
 */
export function StartHome({ mode, home, introSeen = false }: { mode: AppMode | null; home: HomeData; introSeen?: boolean }) {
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
     * «Ishchi qidiryapman» / «Ish qidiryapman» (ega, 2026-12-03: "bossa bo'limga o'tsin — rolni o'zgartirsa o'tadi-ku,
     * shunaqa bo'lib o'tsin"): boshqa bo'lim — Profildagi rol almashtirishdek (rejim yoziladi, "Siz … paneliga o'tdingiz",
     * bosh sahifa o'sha rolda qayta chiziladi); o'zi turgan bo'lim — shu bo'limning barcha e'lonlari ro'yxati.
     * Kasb so'raydigan suhbat — "Qidiruv" (/chat) bo'limida, o'sha yerdagi tugmalar bilan.
     */
    start: (role) => {
      const target = modeOfFind(role);
      setStarting(role);
      if (mode === target) {
        setGoing(true);
        router.push(findHref(EMPTY_FIND, { mode: role, any: true, region: "all" }));
        return;
      }
      startSwitch(async () => {
        const res = await callAction(() => chooseMode(target));
        if (!res.ok) {
          const known = ["network", "offline", "timeout"].includes(res.error ?? "");
          toast.error(t(`common.errors.${known ? res.error : "generic"}`));
          return;
        }
        // cookie o'zgardi — sahifa server amali javobida o'zi yangilanadi (router.refresh() kerak emas)
        announceRoleSwitch(target);
        window.scrollTo({ top: 0 });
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
