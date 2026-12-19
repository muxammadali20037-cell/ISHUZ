"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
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
 * Bosh sahifa (ega, 2026-12-19 namunasi: «7 yoshdan 70 yoshgacha tushunsin, hech kim adashib qolmasin»). Tartib: «Assalomu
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
}: {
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

  return (
    <div className="flex flex-1 flex-col gap-5 py-5" data-guided-empty data-home-start={mode}>
      <section aria-labelledby="home-need" className="space-y-3">
        {/* 2026-12-19 (ega namunasi: «7 yoshdan 70 yoshgacha tushunsin»): salom va katta savol */}
        <div className="px-1">
          <p className="text-base font-semibold text-muted-foreground" data-home-hello>
            {t("easy.guided.home.hello")}
          </p>
          <h1 id="home-need" className="text-2xl font-extrabold leading-tight sm:text-3xl">
            {t("easy.guided.home.need_title")}
          </h1>
        </div>
        {/*
          uchta katta karta (ega namunasi, 2026-12-19): belgi, nomi va nima qilishi (izoh), o'ngda «>»; tanlangan rol (mehmonda —
          «Ish kerak») — ko'k. Telefonda ustma-ust, kompyuterda yonma-yon
        */}
        <div className={cn("grid gap-3", MASTERS_ENABLED ? "md:grid-cols-3" : "md:grid-cols-2")} data-guided-starts data-guided-starts-role={role ?? undefined}>
          <Tile
            tone="seek"
            icon={BriefcaseBusiness}
            label={t("easy.guided.home.tile_seek")}
            hint={t("easy.guided.home.tile_seek_hint")}
            selected={role === "worker"}
            filled={role === "worker" || role === null}
            selectedLabel={t("easy.guided.home.card_selected")}
            busy={act.starting === "jobs"}
            disabled={act.pending}
            onOpen={() => act.start("jobs")}
            start="jobs"
          />
          <Tile
            tone="hire"
            icon={UsersRound}
            label={t("easy.guided.home.tile_hire")}
            hint={t("easy.guided.home.tile_hire_hint")}
            selected={role === "employer"}
            filled={role === "employer"}
            selectedLabel={t("easy.guided.home.card_selected")}
            busy={act.starting === "workers"}
            disabled={act.pending}
            onOpen={() => act.start("workers")}
            start="workers"
          />
          {/* bir martalik xizmatlar (ustalar, ketring…) — alohida bo'lim; rol o'zgarmaydi */}
          {MASTERS_ENABLED ? (
            <Link
              href="/ustalar"
              prefetch={false}
              aria-disabled={act.pending || undefined}
              className={cn(TILE, TILE_PLAIN)}
              data-role-card="service"
              data-service-open
              data-track="masters_entry"
            >
              <span className={cn(TILE_ICON, "bg-role-service text-role-service-ink")} aria-hidden>
                <Wrench className="size-7" strokeWidth={2.2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className={TILE_LABEL} data-tile-title>
                  {t("easy.guided.home.tile_service")}
                </span>
                <span className={cn(TILE_HINT, "text-muted-foreground")}>{t("easy.guided.home.tile_service_hint")}</span>
              </span>
              <ChevronRight className="size-6 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          ) : null}
        </div>
      </section>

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
        className="space-y-2"
        data-home-search
        data-hydrated={hydrated ? "" : undefined}
        data-tour="composer"
      >
        <input type="hidden" name="from" value="home" />
        {/* skriptlarsiz yuborilganda ham — shu qurilmada eslab qolingan hudud (yo'q bo'lsa — butun O'zbekiston) */}
        <input type="hidden" name="region" value={chosen?.value ?? "all"} />
        <label htmlFor="home-q" className="block px-1 text-lg font-bold text-foreground">
          {t("easy.guided.home.search_title")}
        </label>
        {dictation.phase !== "idle" ? (
          <DictationPanel
            dictation={dictation}
            attr="home"
            onStop={(v) => setQ((prev) => withSpoken(prev, v))}
            onSend={(v) => {
              const all = withSpoken(q, v);
              setQ(all);
              if (chosen) act.find(all, chosen);
            }}
          />
        ) : null}
        <div className={cn("flex items-center gap-2", dictation.phase !== "idle" && "hidden")}>
          {/*
            2026-12-19 (ega: «yozuv oynasi kattaligi besunaqay»): maydon doim bir qator (56 px), ko'rsatma qisqa («Masalan: oshpaz»).
            Yirik shriftda ham sig'masa — oxiri «…» bilan
          */}
          <div className="relative min-w-0 flex-1" data-home-field>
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
              className="h-14 w-full text-ellipsis rounded-2xl border-2 border-border-strong bg-card pl-4 pr-12 text-base text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/30 [&::-webkit-search-cancel-button]:hidden"
              data-home-q
            />
            <MicButton dictation={dictation} attr="home" disabled={act.pending} className="absolute right-1 top-1/2 -translate-y-1/2" />
          </div>
          <button
            type="submit"
            disabled={act.pending}
            aria-label={t("easy.guided.home.search")}
            className="press grid size-14 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-60"
            data-home-submit
          >
            <Search className="size-6" strokeWidth={2.5} aria-hidden />
          </button>
        </div>
      </form>

      {/*
        bitta katta sariq «+ E'lon berish — bepul» (ega namunasi, 2026-12-19) — joriy rolda (ish beruvchida — «Vakansiya joylash»).
        «bepul» — faqat to'lov yoqilmagan bo'lsa (postFree)
      */}
      <Button
        type="button"
        size="xl"
        fullWidth
        className="h-auto min-h-16 whitespace-normal rounded-2xl bg-highlight py-2 text-lg font-extrabold leading-tight text-highlight-foreground shadow-sm hover:bg-highlight-hover"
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
  );
}

const TILE = "press flex min-h-22 w-full items-center gap-4 rounded-2xl p-4 text-left disabled:opacity-80 aria-disabled:pointer-events-none";
const TILE_PLAIN = "border border-border bg-card text-foreground shadow-sm hover:border-primary/40 hover:bg-secondary/60";
const TILE_ICON = "grid size-14 shrink-0 place-items-center rounded-2xl";
const TILE_LABEL = "block text-xl font-extrabold leading-tight [overflow-wrap:anywhere]";
const TILE_HINT = "mt-1 block text-base leading-snug [overflow-wrap:anywhere]";

/**
 * Yo'nalish kartasi: belgi, nomi, nima qilishi (izoh) va «>». Bosilsa — «Qidiruv» (boshqa rol bo'lsa, avval rol almashadi).
 * `filled` — ko'k (tanlangan rol; mehmonda — «Ish kerak», namunadagidek); `selected` — haqiqatan tanlangan rol (ekran o'qigichiga).
 */
function Tile({
  tone,
  icon: Icon,
  label,
  hint,
  selected,
  filled,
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
  filled: boolean;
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
      className={cn(TILE, filled ? "bg-primary text-primary-foreground shadow-md hover:bg-primary-hover" : TILE_PLAIN)}
      data-role-card={tone}
      data-selected={selected ? "" : undefined}
      data-guided-start={start}
      data-tour={start === "jobs" ? "start-jobs" : "start-workers"}
      aria-busy={busy || undefined}
    >
      <span className={cn(TILE_ICON, filled ? "bg-primary-foreground/15" : "bg-primary-soft text-primary-ink")} aria-hidden>
        {busy ? <Loader2 className="size-7 animate-spin" /> : <Icon className="size-7" strokeWidth={2.2} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={TILE_LABEL} data-tile-title>
          {label}
        </span>
        <span className={cn(TILE_HINT, filled ? "text-primary-foreground" : "text-muted-foreground")}>{hint}</span>
        {selected ? (
          <span className="sr-only" data-role-selected>
            {selectedLabel}
          </span>
        ) : null}
      </span>
      <ChevronRight className={cn("size-6 shrink-0", filled ? "text-primary-foreground" : "text-muted-foreground")} aria-hidden />
    </button>
  );
}
