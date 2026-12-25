"use client";

import { Suspense, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { BriefcaseBusiness, ChevronRight, Loader2, Plus, Search, UsersRound, Wrench, type LucideIcon } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import type { QuickMode, QuickOption } from "@/features/find/quick-types";
import type { AppMode } from "@/features/mode/mode";
import type { QuickCounts } from "../quick-counts";
import { ChatIntro } from "./chat-intro";
import { MASTERS_ENABLED } from "@/features/masters/flags";
import { DictationPanel, MicButton } from "@/features/voice/voice-button";
import { useDictation } from "@/features/voice/use-dictation";
import { Button } from "@/components/ui/button";
import { HeroCards, HeroLive, HeroPhotos } from "./home-hero";
import type { HeroImage } from "../hero";
import type { HomeLatest } from "../home";

const noopSubscribe = () => () => {};

/**
 * Bosh ekrandagi amallar: "/" (Bosh sahifa) sahifasida — /chat ga o'tib bajariladi (suhbat "Qidiruv"da), /chat'ning bo'sh
 * holatida — shu chatning o'zida
 */
export interface HomeActions {
  pending: boolean;
  /** bosilgan yo'nalish kartasi — belgi o'rnida aylanuvchi (bo'limga o'tilmoqda) */
  starting?: "jobs" | "workers" | null;
  find: (q: string, place: QuickOption) => void;
  start: (role: "jobs" | "workers") => void;
  /** joriy rolda e'lon berish */
  post: () => void;
  /** shu yo'nalishda e'lon berish (karta ichidagi tugma): ish izlovchi — o'zi haqida, ish beruvchi — vakansiya */
  postFor?: (role: "jobs" | "workers") => void;
}

/** ovoz bilan aytilgani: maydonda matn bo'lsa — davomiga qo'shiladi (120 belgigacha) */
function withSpoken(prev: string, spoken: string): string {
  const a = prev.trim();
  const b = spoken.trim();
  return (a && b ? `${a} ${b}` : a || b).slice(0, 120);
}

/**
 * Bosh sahifa — yangi dizayn (2026-12-23, C+A, pastda). Avval (ega, 2026-12-19 namunasi: «7 yoshdan 70 yoshgacha tushunsin, hech kim adashib qolmasin»). Tartib: «Assalomu
 * alaykum! Sizga nima kerak?» → uchta katta karta (Ish kerak · Ishchi kerak · Usta kerak; tanlangan rol — ko'k) → «Nima
 * qidiryapsiz?» maydoni (mikrofon, qidirish tugmasi) → bitta katta sariq «+ E'lon berish — bepul» → yangi mos e'lonlar.
 * Kartalar «Qidiruv»ni ochadi (boshqa rol bo'lsa — avval rol almashadi). «E'lon berish» — joriy rolda (ish beruvchi — vakansiya
 * yordamchisi; ish izlovchi — o'zi haqida e'lon; rol tanlanmagan — ikkala variant).
 */
export function HomeStart({
  act,
  mode,
  role,
  places,
  place: initialPlace,
  action,
  latest,
  introSeen,
  postFree = false,
  hero = null,
}: {
  /**
   * tepadagi blok (ega, 2026-12-24: «A, B, C ni birlashtirib chiqar»): fonda kasb rasmlari, qidiruv ostida jonli e'lonlar
   * qatori va kasb kartochkalari. Rasm yo'q — oddiy ko'k blok; e'lon yo'q — qator ko'rinmaydi
   */
  hero?: { images: HeroImage[]; latest: Promise<HomeLatest | null>; govTotal?: number } | null;
  act: HomeActions;
  mode: QuickMode;
  /** tanlangan rol (ilova rejimi); yo'q — mehmon, rol tanlanmagan */
  role: AppMode | null;
  places: QuickOption[];
  /** shu qurilmada eslab qolingan hudud — qidiruvga o'zi qo'shiladi (maydonda tanlash yo'q) */
  place: string;
  /** skriptlar yuklanmasdan yuborilsa — shu sahifaga ?q=…&region=… bilan (yuklangach o'zi qidiriladi) */
  action: string;
  /** eng yangi e'lonlar (oqim bilan keladi) */
  latest: ReactNode;
  /** video-tushuntirish ko'rilgan (cookie) */
  introSeen: boolean;
  /** e'lon berish hozir bepul (to'lov yoqilmagan) — tugmada «— bepul» */
  postFree?: boolean;
  /** eski chaqiruvlar uchun (bosh sahifada tezkor bo'limlar endi yo'q) */
  counts?: QuickCounts | null;
}) {
  const { t } = useT();
  const [q, setQ] = useState("");
  /** ovoz bilan aytish (2026-12-16): so'zlar shu zahoti ko'rinadi; ↑ — o'zi qidiriladi */
  const dictation = useDictation({ onAutoStop: (v) => setQ((prev) => withSpoken(prev, v)) });
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const jobs = mode === "jobs";
  const chosen = places.find((p) => p.value === initialPlace) ?? places[0];
  const hint = t(jobs ? "easy.guided.home.ai_placeholder_jobs" : "easy.guided.home.ai_placeholder_workers");
  const photos = hero?.images.length ? hero.images : null;
  /** rasmdagi kasbni bosdi — o'sha kasb qidiriladi */
  const pick = (name: string) => {
    if (chosen) act.find(name, chosen);
  };

  return (
    <div className="flex flex-1 flex-col pb-5" data-guided-empty data-home-start={mode}>
      {/*
        Yangi dizayn (ega, 2026-12-23: «dizayn umuman yoqmaydi — oddiy multfilm bo'lib qolgan»; tanlovi — C namunasi, pasti A):
        tepada ko'k blok (salom, savol, qidiruv), ostida oq varaq — uchta yo'nalish qatori (rangli plitalarsiz, ingichka
        belgilar), sariq «E'lon berish», yangi e'lonlar ixcham kartalarda. Telefonda ko'k blok ekran chetidan chetigacha.
      */}
      <section
        aria-labelledby="home-need"
        className={cn(
          "relative isolate -mx-4 overflow-hidden bg-primary px-4 pb-12 pt-6 text-primary-foreground sm:-mx-6 sm:px-6 lg:mx-0 lg:mt-5 lg:rounded-2xl lg:px-10 lg:pb-10 lg:pt-9",
          photos && "pt-24 sm:pt-32 lg:pt-36",
        )}
        data-home-hero={photos ? "photos" : ""}
      >
        {photos ? <HeroPhotos images={photos} onPick={pick} /> : null}
        <p className="text-base font-semibold text-primary-foreground" data-home-hello>
          {t("easy.guided.home.hello")}
        </p>
        {/* ega (2026-12-25): «Sizga nima kerak?» emas — ish beruvchiga «qanday kasb egasi», qolganlarga «qanday ish» */}
        <h1 id="home-need" className="mt-0.5 text-[1.75rem] font-extrabold leading-tight tracking-tight sm:text-4xl">
          {t(jobs ? "easy.guided.home.need_title_jobs" : "easy.guided.home.need_title_workers")}
        </h1>

        {/* qidiruv: bitta maydon — gap «Qidiruv» suhbatida davom etadi (kasb, joy, maosh matndan tushuniladi) */}
        <form
          action={action}
          method="get"
          role="search"
          aria-label={t("easy.guided.home.search_label")}
          onSubmit={(e) => {
            e.preventDefault();
            if (chosen) act.find(q, chosen);
          }}
          className="mt-4 lg:max-w-2xl"
          data-home-search
          data-hydrated={hydrated ? "" : undefined}
          data-tour="composer"
        >
          <input type="hidden" name="from" value="home" />
          {/* skriptlarsiz yuborilganda ham — shu qurilmada eslab qolingan hudud (yo'q bo'lsa — butun O'zbekiston) */}
          <input type="hidden" name="region" value={chosen?.value ?? "all"} />
          <label htmlFor="home-q" className="sr-only">
            {t("easy.guided.home.search_title")}
          </label>
          {dictation.phase !== "idle" ? (
            <DictationPanel
              dictation={dictation}
              attr="home"
              className="text-foreground"
              onStop={(v) => setQ((prev) => withSpoken(prev, v))}
              onSend={(v) => {
                const all = withSpoken(q, v);
                setQ(all);
                if (chosen) act.find(all, chosen);
              }}
            />
          ) : null}
          <div className={cn("flex items-center gap-2", dictation.phase !== "idle" && "hidden")}>
            {/* maydon doim bir qator (56 px), ko'rsatma qisqa («Masalan: oshpaz») — 2026-12-19 */}
            <div className="relative min-w-0 flex-1" data-home-field>
              <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                id="home-q"
                name="q"
                type="search"
                enterKeyHint="search"
                maxLength={120}
                autoComplete="off"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={hint}
                className="h-14 w-full text-ellipsis rounded-2xl border-0 bg-card pl-11 pr-12 text-base text-foreground shadow-sm outline-none placeholder:text-muted-foreground focus-visible:ring-4 focus-visible:ring-primary-foreground/40 [&::-webkit-search-cancel-button]:hidden"
                data-home-q
              />
              <MicButton dictation={dictation} attr="home" disabled={act.pending} className="absolute right-1 top-1/2 -translate-y-1/2" />
            </div>
            <button
              type="submit"
              disabled={act.pending}
              aria-label={t("easy.guided.home.search")}
              className="press grid size-14 shrink-0 place-items-center rounded-2xl bg-primary-foreground/15 text-primary-foreground ring-1 ring-inset ring-primary-foreground/30 hover:bg-primary-foreground/25 disabled:opacity-60"
              data-home-submit
            >
              <Search className="size-6" strokeWidth={2.5} aria-hidden />
            </button>
          </div>
        </form>
        {hero ? (
          <Suspense fallback={null}>
            <HeroLive promise={hero.latest} />
          </Suspense>
        ) : null}
        {photos || (jobs && hero?.govTotal) ? <HeroCards images={photos ?? []} onPick={pick} govTotal={jobs ? (hero?.govTotal ?? 0) : 0} /> : null}
      </section>

      {/* oq varaq ko'k blok ustiga chiqib turadi (telefonda); kompyuterda — oddiy oraliq */}
      <div className="relative -mx-4 -mt-6 flex flex-col gap-5 rounded-t-2xl bg-background px-4 pt-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:mt-6 lg:rounded-none lg:px-0 lg:pt-0">
        {/*
          uchta yo'nalish — ro'yxat qatorlari (ega, 2026-12-23: rangli plitalar yoqmaydi): ingichka ko'k belgi, nomi va izohi, «>».
          Tanlangan rol — nomi ko'k va «Tanlangan» belgisi. Telefonda ustma-ust (chiziq bilan ajratilgan), kompyuterda yonma-yon.
        */}
        <ul
          className={cn("divide-y divide-border md:grid md:gap-3 md:divide-y-0", MASTERS_ENABLED ? "md:grid-cols-3" : "md:grid-cols-2")}
          aria-label={t("easy.guided.home.need_title")}
          data-guided-starts
          data-guided-starts-role={role ?? undefined}
        >
          <li>
            <Tile
              tone="seek"
              icon={BriefcaseBusiness}
              label={t("easy.guided.home.tile_seek")}
              hint={t("easy.guided.home.tile_seek_hint")}
              selected={role === "worker"}
              selectedLabel={t("easy.guided.home.card_selected")}
              busy={act.starting === "jobs"}
              disabled={act.pending}
              onOpen={() => act.start("jobs")}
              start="jobs"
            />
          </li>
          <li>
            <Tile
              tone="hire"
              icon={UsersRound}
              label={t("easy.guided.home.tile_hire")}
              hint={t("easy.guided.home.tile_hire_hint")}
              selected={role === "employer"}
              selectedLabel={t("easy.guided.home.card_selected")}
              busy={act.starting === "workers"}
              disabled={act.pending}
              onOpen={() => act.start("workers")}
              start="workers"
            />
          </li>
          {/* bir martalik xizmatlar (ustalar, ketring…) — alohida bo'lim; rol o'zgarmaydi */}
          {MASTERS_ENABLED ? (
            <li>
              <Link href="/ustalar" prefetch={false} aria-disabled={act.pending || undefined} className={TILE} data-role-card="service" data-service-open data-track="masters_entry">
                <Wrench className={TILE_ICON} strokeWidth={1.8} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className={TILE_LABEL} data-tile-title>
                    {t("easy.guided.home.tile_service")}
                  </span>
                  <span className={TILE_HINT}>{t("easy.guided.home.tile_service_hint")}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ) : null}
        </ul>

        {/*
          bitta katta sariq «+ E'lon berish — bepul» (ega namunasi, 2026-12-19) — joriy rolda (ish beruvchida — «Vakansiya joylash»).
          «bepul» — faqat to'lov yoqilmagan bo'lsa (postFree)
        */}
        <Button
          type="button"
          size="xl"
          fullWidth
          className="h-auto min-h-14 whitespace-normal rounded-2xl bg-highlight py-2 text-lg font-extrabold leading-tight text-highlight-foreground hover:bg-highlight-hover lg:mx-auto lg:w-auto lg:min-w-96 lg:px-10"
          onClick={() => act.post()}
          disabled={act.pending}
          data-guided-start="post"
          data-home-post
          data-tour="post"
        >
          <Plus className="size-6 shrink-0" strokeWidth={3} aria-hidden />{" "}
          {t(role === "employer" ? (postFree ? "easy.guided.home.hire_post_free" : "easy.guided.home.card_hire_post") : postFree ? "easy.guided.home.post_free" : "easy.guided.home.post_button")}
        </Button>

        {latest}

        {/* video-tushuntirish — sahifa oxirida kichik «▶ Qanday ishlaydi?» (birinchi ekranni egallamaydi) */}
        <div className="flex justify-center">
          <ChatIntro seen={introSeen} collapsed={!introSeen} />
        </div>
      </div>
    </div>
  );
}

// qator (telefonda) / karta (kompyuterda): rangli plita yo'q — faqat ingichka ko'k belgi
const TILE =
  "press flex min-h-[4.5rem] w-full items-center gap-4 py-3.5 text-left text-foreground disabled:opacity-80 aria-disabled:pointer-events-none md:h-full md:rounded-2xl md:border md:border-border md:px-4 md:hover:border-primary/40 hover:text-primary-ink";
const TILE_ICON = "size-7 shrink-0 text-primary-ink";
const TILE_LABEL = "block text-lg font-extrabold leading-tight [overflow-wrap:anywhere]";
const TILE_HINT = "mt-0.5 block text-sm leading-snug text-muted-foreground [overflow-wrap:anywhere]";

/**
 * Yo'nalish qatori: ingichka belgi, nomi, nima qilishi (izoh) va «>». Bosilsa — «Qidiruv» (boshqa rol bo'lsa, avval rol
 * almashadi). Tanlangan rol — nomi ko'k va kichik «Tanlangan» belgisi (rangli plita va to'ldirilgan karta yo'q — 2026-12-23).
 */
function Tile({
  tone,
  icon: Icon,
  label,
  hint,
  selected,
  selectedLabel,
  busy,
  disabled,
  onOpen,
  start,
}: {
  tone: "seek" | "hire";
  icon: LucideIcon;
  label: string;
  hint: string;
  selected: boolean;
  selectedLabel: string;
  busy: boolean;
  disabled: boolean;
  onOpen: () => void;
  start: "jobs" | "workers";
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={disabled}
      className={cn(TILE, selected && "md:border-primary/50")}
      data-role-card={tone}
      data-selected={selected ? "" : undefined}
      data-guided-start={start}
      data-tour={start === "jobs" ? "start-jobs" : "start-workers"}
      aria-busy={busy || undefined}
    >
      {busy ? <Loader2 className={cn(TILE_ICON, "animate-spin")} aria-hidden /> : <Icon className={TILE_ICON} strokeWidth={1.8} aria-hidden />}
      <span className="min-w-0 flex-1">
        <span className={cn(TILE_LABEL, selected && "text-primary-ink")} data-tile-title>
          {label}
        </span>
        <span className={TILE_HINT}>{hint}</span>
      </span>
      {selected ? (
        <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-1 text-xs font-bold text-primary-ink" data-role-selected>
          {selectedLabel}
        </span>
      ) : null}
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  );
}
