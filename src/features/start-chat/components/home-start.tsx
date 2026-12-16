"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUp, BriefcaseBusiness, Check, ChevronRight, Loader2, Plus, Sparkles, UsersRound, Wrench, type LucideIcon } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import type { QuickMode, QuickOption } from "@/features/find/quick-types";
import type { AppMode } from "@/features/mode/mode";
import type { QuickCounts } from "../quick-counts";
import { ChatIntro } from "./chat-intro";
import { MASTERS_ENABLED } from "@/features/masters/flags";
import { VoiceButton, voiceClock, type VoiceState } from "@/features/voice/voice-button";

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

/**
 * Bosh sahifa (ega, 2026-12-15, «Final UX redesign»): «Foydalanuvchi birinchi kirishidayoq qayerga bosishini bilsin».
 * Tartib: brend sarlavhasi (ilova yuqori paneli) → katta sarlavha → «Ish qidiryapman» (och ko'k karta) → «Menga ishchi kerak»
 * (to'q ko'k karta) → AI qidiruv maydoni → yangi mos e'lonlar → pastki menyu. Takror elementlar olib tashlandi: tezkor
 * bo'limlar, alohida sariq «E'lon berish» (endi — har kartaning ichida, o'sha yo'nalishda), hudud tanlash (AI matndan o'zi
 * tushunadi, kerak bo'lsa so'raydi). Qidiruv — bitta tizim: maydonga yozilgan gap «Qidiruv» (/chat) suhbatini ochadi.
 * Avvalgi ko'rinish: 2026-11-23 «C — qidiruv qatori» (sarlavha, qidiruv qatori, uchta tugma, tezkor bo'limlar).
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
  /** ovoz bilan yozish (2026-12-16): aytilgan gap matnga aylanib o'zi qidiriladi / e'lon berishga yo'naltiriladi */
  const [voice, setVoice] = useState<{ state: VoiceState; seconds: number }>({ state: "idle", seconds: 0 });
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const jobs = mode === "jobs";
  const chosen = places.find((p) => p.value === initialPlace) ?? places[0];
  const hint =
    voice.state === "recording"
      ? t("easy.voice.listening", { time: voiceClock(voice.seconds) })
      : voice.state === "busy"
        ? t("easy.voice.busy")
        : t(jobs ? "easy.guided.home.ai_placeholder_jobs" : "easy.guided.home.ai_placeholder_workers");
  const seekSelected = role === "worker";
  const hireSelected = role === "employer";
  const postFor = act.postFor ?? (() => act.post());

  return (
    <div className="flex flex-1 flex-col gap-5 py-5" data-guided-empty data-home-start={mode}>
      <div className="space-y-2">
        <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight [overflow-wrap:anywhere] sm:text-5xl">{t("easy.guided.home.title")}</h1>
        <p className="text-base leading-snug text-muted-foreground sm:text-lg">{t("easy.guided.home.subtitle")}</p>
      </div>

      {/* ikki yo'nalish — butun karta bosiladi; ichida o'sha yo'nalishda e'lon berish (kompyuterda — yonma-yon) */}
      <div className="grid gap-3 md:grid-cols-2" data-guided-starts data-guided-starts-role={role ?? undefined}>
        <RoleCard
          tone="seek"
          icon={BriefcaseBusiness}
          title={t("easy.guided.home.card_seek_title")}
          sub={t("easy.guided.home.card_seek_sub")}
          postLabel={t("easy.guided.home.card_seek_post")}
          selected={seekSelected}
          selectedLabel={t("easy.guided.home.card_selected")}
          busy={act.starting === "jobs"}
          disabled={act.pending}
          onOpen={() => act.start("jobs")}
          onPost={() => postFor("jobs")}
          start="jobs"
          // tanishuv: e'lon berish — joriy yo'nalishdagi kartada (mehmonda — shu, ish izlovchi kartasida)
          tourPost={!hireSelected}
        />
        <RoleCard
          tone="hire"
          icon={UsersRound}
          title={t("easy.guided.home.card_hire_title")}
          sub={t("easy.guided.home.card_hire_sub")}
          postLabel={t("easy.guided.home.card_hire_post")}
          selected={hireSelected}
          selectedLabel={t("easy.guided.home.card_selected")}
          busy={act.starting === "workers"}
          disabled={act.pending}
          onOpen={() => act.start("workers")}
          onPost={() => postFor("workers")}
          start="workers"
          tourPost={hireSelected}
        />
        {/* uchinchi yo'nalish — bir martalik xizmatlar (ega, 2026-12-16): ixchamroq, ikki karta ostida (kompyuterda — butun qator) */}
        {MASTERS_ENABLED ? (
          <ServiceCard
            title={t("easy.guided.home.card_service_title")}
            sub={t("easy.guided.home.card_service_sub")}
            postLabel={t("easy.guided.home.card_service_post")}
            postShort={t("easy.guided.home.card_service_post_short")}
            disabled={act.pending}
          />
        ) : null}
      </div>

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
        className="space-y-2"
        data-home-search
        data-hydrated={hydrated ? "" : undefined}
        data-tour="composer"
      >
        <input type="hidden" name="from" value="home" />
        {/* skriptlarsiz yuborilganda ham — shu qurilmada eslab qolingan hudud (yo'q bo'lsa — butun O'zbekiston) */}
        <input type="hidden" name="region" value={chosen?.value ?? "all"} />
        <label htmlFor="home-q" className="flex items-center gap-1.5 px-1 text-sm font-bold text-foreground">
          <Sparkles className="size-4 text-primary-ink" aria-hidden />
          {t("easy.guided.home.ai_label")}
        </label>
        {/*
          ko'rsatma tor telefonda kesilmaydi — ikkinchi qatorga o'tadi: ko'rinadigan matn maydon ostidagi qatlam (balandlik
          shunga qarab), maydonning o'z placeholder'i shaffof — ekran o'qigich uchun
        */}
        <div className="relative flex items-stretch rounded-2xl border border-border bg-card shadow-sm transition-colors focus-within:border-primary" data-home-field>
          <div className="relative min-w-0 flex-1">
            <span aria-hidden className={cn("pointer-events-none block min-h-14 py-4 pl-4 pr-2 text-base leading-6 text-muted-foreground", q && "invisible")} data-home-hint>
              {hint}
            </span>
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
              className="absolute inset-0 size-full rounded-l-2xl bg-transparent pl-4 pr-2 text-base text-foreground outline-none placeholder:text-transparent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 [&::-webkit-search-cancel-button]:hidden"
              data-home-q
            />
          </div>
          <div className="flex items-center gap-1 p-1.5">
            {!q.trim() ? (
              <VoiceButton
                attr="home"
                disabled={act.pending}
                onState={(state, seconds) => setVoice({ state, seconds })}
                onText={(text) => {
                  setQ(text);
                  if (chosen) act.find(text, chosen);
                }}
              />
            ) : null}
            <button
              type="submit"
              disabled={act.pending}
              aria-label={t("easy.guided.home.search")}
              className="press grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
              data-home-submit
            >
              <ArrowUp className="size-5" strokeWidth={2.5} aria-hidden />
            </button>
          </div>
        </div>
      </form>

      {latest}

      {/* video-tushuntirish — sahifa oxirida kichik «▶ Qanday ishlaydi?» (birinchi ekranni egallamaydi) */}
      <div className="flex justify-center">
        <ChatIntro seen={introSeen} collapsed={!introSeen} />
      </div>
    </div>
  );
}

/**
 * Yo'nalish kartasi (ega, 2026-12-15): «Ish qidiryapman» — och ko'k, «Menga ishchi kerak» — to'q ko'k; rang rejimga bog'liq
 * emas (globals.css: --role-seek / --role-hire). Butun yuqori qism — bitta tugma (bo'limga o'tish); pastda — shu yo'nalishda
 * e'lon berish. Tanlangan rol — «✓ Tanlangan» belgisi bilan.
 */
function RoleCard({
  tone,
  icon: Icon,
  title,
  sub,
  postLabel,
  selected,
  selectedLabel,
  busy,
  disabled,
  onOpen,
  onPost,
  start,
  tourPost,
}: {
  tone: "seek" | "hire";
  icon: LucideIcon;
  title: string;
  sub: string;
  postLabel: string;
  selected: boolean;
  selectedLabel: string;
  busy: boolean;
  disabled: boolean;
  onOpen: () => void;
  onPost: () => void;
  start: "jobs" | "workers";
  tourPost: boolean;
}) {
  const seek = tone === "seek";
  return (
    <div
      className={cn(
        "relative flex flex-col overflow-hidden rounded-2xl shadow-sm",
        seek ? "border border-role-seek-line bg-role-seek text-foreground" : "bg-role-hire text-role-hire-foreground",
        selected && (seek ? "ring-2 ring-role-seek-ink/50" : "ring-2 ring-role-hire/40 ring-offset-2 ring-offset-background"),
      )}
      data-role-card={tone}
      data-selected={selected ? "" : undefined}
    >
      <button
        type="button"
        onClick={onOpen}
        disabled={disabled}
        className="press flex min-h-22 w-full items-center gap-4 p-4 text-left disabled:opacity-80"
        data-guided-start={start}
        data-tour={start === "jobs" ? "start-jobs" : "start-workers"}
        aria-busy={busy || undefined}
      >
        <span className={cn("grid size-14 shrink-0 place-items-center rounded-2xl", seek ? "bg-card text-role-seek-ink shadow-sm" : "bg-role-hire-foreground/12 text-role-hire-foreground")} aria-hidden>
          {busy ? <Loader2 className="size-7 animate-spin" /> : <Icon className="size-7" strokeWidth={2} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xl font-extrabold leading-tight tracking-tight [overflow-wrap:anywhere]">{title}</span>
          <span className={cn("mt-1 block text-base leading-snug [overflow-wrap:anywhere]", seek ? "text-muted-foreground" : "text-role-hire-muted")}>{sub}</span>
        </span>
        <ChevronRight className={cn("size-6 shrink-0", seek ? "text-role-seek-ink" : "text-role-hire-foreground")} aria-hidden />
      </button>
      <div className={cn("flex items-center justify-between gap-2 border-t px-4 py-2", seek ? "border-role-seek-line/70" : "border-role-hire-foreground/15")}>
        <button
          type="button"
          onClick={onPost}
          disabled={disabled}
          className={cn(
            "press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-base font-bold disabled:opacity-60",
            seek ? "bg-card text-role-seek-ink hover:bg-card/80" : "bg-role-hire-foreground/12 text-role-hire-foreground hover:bg-role-hire-foreground/20",
          )}
          // [data-guided-start="post"] — joriy roldagi e'lon berish (avvalgi sariq tugma o'rnida); ikkinchisi — post-<yo'nalish>
          data-guided-start={tourPost ? "post" : `post-${start}`}
          data-role-post={tone}
          {...(tourPost ? { "data-tour": "post" } : {})}
        >
          <Plus className="size-5" strokeWidth={2.5} aria-hidden /> {postLabel}
        </button>
        {/* tanlangan yo'nalish — pastki qatorda (sarlavhani surmaydi) */}
        {selected ? (
          <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-bold", seek ? "bg-card text-role-seek-ink" : "bg-role-hire-foreground/15 text-role-hire-foreground")} data-role-selected>
            <Check className="size-4" strokeWidth={3} aria-hidden /> {selectedLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/**
 * «Xizmat ko'rsataman» (ega, 2026-12-16: "ustalar… ketring xizmatlari… o'zini bir martalik xizmatini taklif qiladiganlar
 * ko'p; ish beruvchilar, ishchi izlovchilar yoniga, pastiga sal kichkinaytirib, chiroyliroq"): ikki asosiy kartadan ixcham —
 * bitta qator (telefonda AI qidiruv maydoni birinchi ekranda qolsin), turkuaz (xizmatlar bo'limi rangi). Chap qism — xizmatlar
 * ro'yxati (mijoz usta/xizmat qidiradi), o'ngda — o'z xizmatini joylash. Rol o'zgarmaydi: xizmatlar ikkala rolga ham tegishli.
 */
function ServiceCard({
  title,
  sub,
  postLabel,
  postShort,
  disabled,
}: {
  title: string;
  sub: string;
  postLabel: string;
  postShort: string;
  disabled: boolean;
}) {
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-role-service-line bg-role-service p-2.5 shadow-sm md:col-span-2 md:p-3" data-role-card="service">
      <Link
        href="/ustalar"
        prefetch={false}
        aria-disabled={disabled || undefined}
        className="press flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl pr-1"
        data-track="masters_entry"
        data-service-open
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-card text-role-service-ink shadow-sm" aria-hidden>
          <Wrench className="size-5" strokeWidth={2.2} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-extrabold leading-tight tracking-tight [overflow-wrap:anywhere]">{title}</span>
          <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-muted-foreground">{sub}</span>
        </span>
        <ChevronRight className="hidden size-5 shrink-0 text-role-service-ink md:block" aria-hidden />
      </Link>
      <Link
        href="/ustalar/elon"
        prefetch={false}
        aria-disabled={disabled || undefined}
        className="press inline-flex min-h-11 shrink-0 items-center justify-center gap-1 rounded-xl bg-role-service-ink px-3 text-base font-bold text-primary-foreground hover:opacity-90"
        data-track="post_start"
        data-track-to="services"
        data-service-post
      >
        <Plus className="size-5" strokeWidth={2.5} aria-hidden /> <span className="md:hidden">{postShort}</span>
        <span className="hidden md:inline">{postLabel}</span>
      </Link>
    </div>
  );
}
