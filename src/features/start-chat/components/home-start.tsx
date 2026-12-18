"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { BriefcaseBusiness, ChevronRight, Loader2, Plus, Search, Sparkles, UsersRound, Wrench, type LucideIcon } from "lucide-react";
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
 * Bosh sahifa (ega, 2026-12-18: «Bosh ekrani shunaqa soddalashtir» — namunaviy rasm bilan). Tartib: «Sizga nima kerak?» →
 * uchta ixcham plitka (Ish qidiryapman · Ishchi kerak · Xizmatlar; tanlangan rol — ko'k) → «AI yordamchisidan so'rang» kartasi
 * (maydon + mikrofon, alohida qidirish tugmasi, ostida namunaviy so'rovlar) → bitta katta «E'lon berish» → yangi mos e'lonlar.
 * Plitkalar avvalgidek bitta bosishda o'sha bo'lim ro'yxatini ochadi (2026-12-15: «bitta bosishda ochilsin»; boshqa rol bo'lsa —
 * avval rol almashadi). «E'lon berish» — joriy rolda (ish beruvchi — vakansiya yordamchisi; ish izlovchi — o'zi haqida e'lon;
 * rol tanlanmagan — ikkala variant). Avvalgi ko'rinish (2026-12-15): katta sarlavha va ikki katta karta, har birida e'lon berish.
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
  const kind = jobs ? "jobs" : "workers";
  // namunaviy so'rovlar (bosilsa — o'sha gap bilan qidiriladi); bozor statistikasi emas
  const chips = [1, 2].map((n) => ({ label: t(`easy.guided.home.chip_${kind}_${n}`), q: t(`easy.guided.home.chip_${kind}_${n}_q`) }));

  return (
    <div className="flex flex-1 flex-col gap-5 py-5" data-guided-empty data-home-start={mode}>
      <section aria-labelledby="home-need" className="space-y-2.5">
        <h1 id="home-need" className="px-1 text-lg font-semibold text-muted-foreground">
          {t("easy.guided.home.need_title")}
        </h1>
        {/*
          2026-12-18 (ega: «plitkalar tushunarsiz»): har yo'nalish — alohida qator: belgi, nomi va nima qilishi (izoh), o'ngda «>»;
          telefonda ustma-ust, kompyuterda yonma-yon
        */}
        <div
          className={cn("grid gap-1.5 rounded-2xl border border-border/70 bg-card p-1.5 shadow-sm sm:gap-2 sm:p-2", MASTERS_ENABLED ? "md:grid-cols-3" : "md:grid-cols-2")}
          data-guided-starts
          data-guided-starts-role={role ?? undefined}
        >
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
          {/* bir martalik xizmatlar (ustalar, ketring…) — alohida bo'lim; rol o'zgarmaydi */}
          {MASTERS_ENABLED ? (
            <Link
              href="/ustalar"
              prefetch={false}
              aria-disabled={act.pending || undefined}
              className={cn(TILE, "bg-secondary text-foreground hover:bg-border/60")}
              data-role-card="service"
              data-service-open
              data-track="masters_entry"
            >
              <span className={cn(TILE_ICON, "bg-role-service text-role-service-ink")} aria-hidden>
                <Wrench className="size-6" strokeWidth={2.2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className={TILE_LABEL} data-tile-title>
                  {t("easy.guided.home.tile_service")}
                </span>
                <span className={cn(TILE_HINT, "text-muted-foreground")}>{t("easy.guided.home.tile_service_hint")}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          ) : null}
        </div>
      </section>

      {/* AI qidiruv: bitta maydon — gap «Qidiruv» suhbatida davom etadi (kasb, joy, maosh matndan tushuniladi) */}
      <form
        action={action}
        method="get"
        role="search"
        aria-label={t("easy.guided.home.search_label")}
        onSubmit={(e) => {
          e.preventDefault();
          if (chosen) act.find(q, chosen);
        }}
        className="space-y-3 rounded-2xl border border-border/70 bg-card p-4 shadow-sm"
        data-home-search
        data-hydrated={hydrated ? "" : undefined}
        data-tour="composer"
      >
        <input type="hidden" name="from" value="home" />
        {/* skriptlarsiz yuborilganda ham — shu qurilmada eslab qolingan hudud (yo'q bo'lsa — butun O'zbekiston) */}
        <input type="hidden" name="region" value={chosen?.value ?? "all"} />
        <label htmlFor="home-q" className="flex items-center gap-2 text-lg font-bold text-foreground">
          <Sparkles className="size-5 shrink-0 text-primary-ink" aria-hidden />
          {t("easy.guided.home.ai_title")}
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
        <div className={cn("flex items-start gap-2", dictation.phase !== "idle" && "hidden")}>
          {/*
            ko'rsatma tor telefonda kesilmaydi — ikkinchi qatorga o'tadi: ko'rinadigan matn maydon ostidagi qatlam (balandlik
            shunga qarab), maydonning o'z placeholder'i shaffof — ekran o'qigich uchun
          */}
          {/*
            2026-12-18 (ega telefonidagi rasm — yirik shrift): ko'rsatma 2–3 qatorga o'tsa ham kursor birinchi qatorda turadi
            (maydon tepada, ko'rsatma bilan bir qatorda); yozila boshlagach ko'rsatma yo'qoladi va maydon bir qatorga qaytadi
          */}
          <div className="relative min-h-14 min-w-0 flex-1 rounded-xl border border-border-strong bg-card transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30" data-home-field data-focus-ring>
            {!q ? (
              <span aria-hidden className="pointer-events-none block py-4 pl-4 pr-14 text-base leading-6 text-muted-foreground" data-home-hint>
                {hint}
              </span>
            ) : null}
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
              className="absolute inset-x-0 top-0 h-14 w-full rounded-xl bg-transparent pl-4 pr-14 text-base leading-6 text-foreground outline-none placeholder:text-transparent [&::-webkit-search-cancel-button]:hidden"
              data-home-q
            />
            <MicButton dictation={dictation} attr="home" disabled={act.pending} className="absolute right-1.5 top-1.5" />
          </div>
          <button
            type="submit"
            disabled={act.pending}
            aria-label={t("easy.guided.home.search")}
            className="press grid size-14 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
            data-home-submit
          >
            <Search className="size-6" strokeWidth={2.5} aria-hidden />
          </button>
        </div>
        {/* sig'masa — keyingi qatorga o'tadi (chetda kesilib qolmaydi; 2026-12-18, yirik shriftli telefon) */}
        <div className="flex flex-wrap gap-2" data-home-chips>
          {chips.map((c) => (
            <button
              key={c.label}
              type="button"
              disabled={act.pending}
              onClick={() => chosen && act.find(c.q, chosen)}
              className="press inline-flex min-h-11 max-w-full items-center rounded-full border border-border bg-secondary px-3.5 py-1.5 text-left text-sm font-semibold text-foreground hover:bg-border/60 disabled:opacity-60"
              data-home-chip
            >
              {c.label}
            </button>
          ))}
        </div>
      </form>

      {/* bitta katta «E'lon berish» — joriy rolda (ish beruvchida — «Vakansiya joylash») */}
      <Button
        type="button"
        size="xl"
        fullWidth
        className="h-14 text-lg shadow-sm"
        onClick={() => act.post()}
        disabled={act.pending}
        data-guided-start="post"
        data-home-post
        data-tour="post"
      >
        <Plus className="size-6" strokeWidth={2.5} aria-hidden /> {t(role === "employer" ? "easy.guided.home.card_hire_post" : "easy.guided.home.post_button")}
      </Button>

      {latest}

      {/* video-tushuntirish — sahifa oxirida kichik «▶ Qanday ishlaydi?» (birinchi ekranni egallamaydi) */}
      <div className="flex justify-center">
        <ChatIntro seen={introSeen} collapsed={!introSeen} />
      </div>
    </div>
  );
}

const TILE = "press flex min-h-18 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left disabled:opacity-80 aria-disabled:pointer-events-none";
const TILE_ICON = "grid size-12 shrink-0 place-items-center rounded-xl";
const TILE_LABEL = "block text-lg font-extrabold leading-tight [overflow-wrap:anywhere]";
const TILE_HINT = "mt-0.5 block text-sm leading-snug [overflow-wrap:anywhere]";

/**
 * Yo'nalish qatori: belgi, nomi, nima qilishi (izoh) va «>». Bosilsa — o'sha bo'lim ro'yxati (boshqa rol bo'lsa, avval rol
 * almashadi). Tanlangan rol — ko'k.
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
      className={cn(TILE, selected ? "bg-primary text-primary-foreground shadow-md" : "bg-secondary text-foreground hover:bg-border/60")}
      data-role-card={tone}
      data-selected={selected ? "" : undefined}
      data-guided-start={start}
      data-tour={start === "jobs" ? "start-jobs" : "start-workers"}
      aria-busy={busy || undefined}
    >
      <span className={cn(TILE_ICON, selected ? "bg-primary-foreground/15" : "bg-card text-primary-ink shadow-sm")} aria-hidden>
        {busy ? <Loader2 className="size-6 animate-spin" /> : <Icon className="size-6" strokeWidth={2.2} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={TILE_LABEL} data-tile-title>
          {label}
        </span>
        <span className={cn(TILE_HINT, selected ? "text-primary-foreground" : "text-muted-foreground")}>{hint}</span>
        {selected ? (
          <span className="sr-only" data-role-selected>
            {selectedLabel}
          </span>
        ) : null}
      </span>
      <ChevronRight className={cn("size-5 shrink-0", selected ? "text-primary-foreground" : "text-muted-foreground")} aria-hidden />
    </button>
  );
}
