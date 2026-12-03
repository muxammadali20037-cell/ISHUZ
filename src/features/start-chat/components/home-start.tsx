"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { Award, BriefcaseBusiness, CalendarClock, GraduationCap, Hammer, Laptop, MapPin, Plus, Search, Sparkles, UsersRound, type LucideIcon } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { EMPTY_FIND, findHref } from "@/features/find/params";
import type { QuickMode, QuickOption } from "@/features/find/quick-types";
import type { AppMode } from "@/features/mode/mode";
import { employerQuickFilters, seekerQuickFilters } from "@/features/landing/quick-filters";
import { ChatIntro } from "./chat-intro";
import { StartTile } from "./start-tile";
import { MASTERS_ENABLED } from "@/features/masters/flags";
import { quickChip, type QuickCounts } from "../quick-counts";

const noopSubscribe = () => () => {};

/**
 * Bosh ekran — chat bo'sh holati (ega, 2026-11-23: variantlardan "C — qidiruv qatori" tanlandi, rang — sariq "E'lon
 * berish"). Tepadan: sarlavha → qidiruv qatori (kasb + hudud + "Qidirish") → uchta ingichka tugma (Ishchi qidiryapman /
 * Ish qidiryapman — yashil / E'lon berish — sariq) → tezkor bo'limlar → eng yangi haqiqiy e'lonlar → "Qanday ishlaydi?".
 * Qidiruv va «E'lon berish» — shu chatning o'zi: natijalar, savollar va e'lon berish suhbat ichida davom etadi. «Ishchi/Ish
 * qidiryapman» — "/" sahifasida bo'limga o'tish (rol almashtirishdek, 2026-12-03), /chat'da — suhbat.
 * Ish beruvchi rejimida qidiruv — ishchilar, bo'limlar — ishchilar bo'limlari.
 */
/**
 * Bosh ekrandagi amallar: "/" (Bosh sahifa) sahifasida — /chat ga o'tib bajariladi (suhbat "Qidiruv"da), /chat'ning bo'sh
 * holatida — shu chatning o'zida
 */
export interface HomeActions {
  pending: boolean;
  /** bosilgan «Ishchi/Ish qidiryapman» tugmasi — belgi o'rnida aylanuvchi (bo'limga o'tilmoqda) */
  starting?: "jobs" | "workers" | null;
  find: (q: string, place: QuickOption) => void;
  start: (role: "jobs" | "workers") => void;
  post: () => void;
}

export function HomeStart({
  act,
  mode,
  role,
  places,
  place: initialPlace,
  action,
  latest,
  introSeen,
  counts = null,
}: {
  act: HomeActions;
  mode: QuickMode;
  /** tanlangan rol (ilova rejimi); yo'q — mehmon, rol tanlanmagan */
  role: AppMode | null;
  places: QuickOption[];
  place: string;
  /** skriptlar yuklanmasdan yuborilsa — shu sahifaga ?q=…&region=… bilan (yuklangach o'zi qidiriladi) */
  action: string;
  /** eng yangi e'lonlar (oqim bilan keladi) */
  latest: ReactNode;
  /** video-tushuntirish ko'rilgan (cookie) */
  introSeen: boolean;
  /** tezkor bo'limlardagi sonlar: 0 — tugma yashiriladi (bo'sh sahifaga olib bormaydi) */
  counts?: QuickCounts | null;
}) {
  const { t } = useT();
  const [q, setQ] = useState("");
  const [place, setPlace] = useState(initialPlace);
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const jobs = mode === "jobs";
  const chosen = places.find((p) => p.value === place) ?? places[0];
  const hint = t("easy.guided.home.placeholder");

  return (
    <div className="flex flex-1 flex-col gap-5 py-4" data-guided-empty data-home-start={mode}>
      <div className="space-y-1.5">
        <h1 className="text-3xl font-extrabold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-4xl">{t("easy.guided.home.title")}</h1>
        <p className="text-lg leading-snug text-muted-foreground">{t("easy.guided.home.subtitle")}</p>
        {/*
          video-tushuntirish: birinchi marta — sarlavha ostida kichik "▶ Qanday ishlaydi?" tugmasi (ega, 2026-11-30: katta oyna
          telefonda birinchi ekranni egallab, qidiruvni pastga surardi; avval — 2026-11-22, tepada ochiq oyna); ko'rilgach — pastda
        */}
        {introSeen ? null : (
          <div className="flex flex-col items-start pt-1.5">
            <ChatIntro seen={false} collapsed className="mx-0" />
          </div>
        )}
      </div>

      <form
        action={action}
        method="get"
        role="search"
        aria-label={t("easy.guided.home.search_label")}
        onSubmit={(e) => {
          e.preventDefault();
          if (chosen) act.find(q, chosen);
        }}
        className="grid grid-cols-1 gap-2 rounded-2xl border border-border bg-card p-3 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto] xl:grid-cols-[minmax(0,1fr)_17rem_auto]"
        data-home-search
        data-hydrated={hydrated ? "" : undefined}
        data-tour="composer"
      >
        {/* skriptlarsiz yuborilganda ham — bosh ekrandan (suhbat yangidan boshlanadi) */}
        <input type="hidden" name="from" value="home" />
        <div className="min-w-0 sm:col-span-2 xl:col-span-1">
          <label htmlFor="home-q" className="sr-only">
            {t(jobs ? "easy.guided.home.q_label_jobs" : "easy.guided.home.q_label_workers")}
          </label>
          {/*
            ko'rsatma (ega, 2026-11-23: sig'sin; 2026-11-27: "O'zingizga mos ish va ishchini toping"): tor telefonda kesilmaydi, ikkinchi
            qatorga o'tadi. Ko'rinadigan matn — maydon ostidagi qatlam (maydon balandligi shunga qarab); maydonning o'z
            placeholder'i shaffof — ekran o'qigich uchun
          */}
          <div className="relative rounded-xl border border-input bg-card transition-colors focus-within:border-primary" data-home-field>
            <Search className="pointer-events-none absolute left-4 top-3.5 size-5 text-muted-foreground" aria-hidden />
            <span aria-hidden className={cn("pointer-events-none block min-h-12 py-3 pl-11 pr-3.5 text-base leading-6 text-muted-foreground", q && "invisible")} data-home-hint>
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
              className="absolute inset-0 size-full rounded-xl bg-transparent pl-11 pr-3.5 text-base text-foreground outline-none placeholder:text-transparent focus-visible:ring-2 focus-visible:ring-primary/20 [&::-webkit-search-cancel-button]:hidden"
              data-home-q
            />
          </div>
        </div>
        <div className="relative min-w-0">
          <label htmlFor="home-place" className="sr-only">
            {t("easy.guided.home.region_label")}
          </label>
          <MapPin className="pointer-events-none absolute left-4 top-1/2 z-10 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Select id="home-place" name="region" options={places} value={place} onChange={(e) => setPlace(e.target.value)} className="h-12 rounded-xl pl-11" data-home-place />
        </div>
        <Button type="submit" size="lg" className="h-12 shrink-0 rounded-xl px-6 text-base" disabled={act.pending} data-home-submit>
          {t("easy.guided.home.search")}
        </Button>
      </form>

      {/*
        ega (2026-11-23, variantlardan "1 — nurli shisha"): oynali tugmalar, ichidan rangli nur taraladi.
        ega (2026-11-27: "«Ishchi qidiryapman» tagiga yashil rangda «Ish qidiryapman» — ikkala panelda ham bo'lsin, kichikroq,
        ingichkaroq; ikkala tugma ham ishlasin; kirish menyusida ham shunaqa"): har kimga (ish izlovchi, ish beruvchi, mehmon)
        ikkala tugma ham — to'q ko'k «Ishchi qidiryapman», ostida yashil «Ish qidiryapman», keyin sariq «E'lon berish»; uchalasi
        ingichka, ustma-ust (kompyuterda — yonma-yon). Boshqa rol tugmasi bosilsa — o'sha qidiruv boshlanadi va rejim almashadi
        (guided.ts commitRole). "E'lon berish"da rol tanlangan bo'lsa kimligi so'ralmaydi, mehmonda — so'raladi.
      */}
      <div className="grid gap-2 sm:gap-2.5 lg:grid-cols-3" data-guided-starts data-guided-starts-role={role ?? undefined}>
        <StartTile look="flat" icon={UsersRound} label={t("easy.guided.start_workers")} tone="navy" disabled={act.pending} busy={act.starting === "workers"} onClick={() => act.start("workers")} data-guided-start="workers" data-tour="start-workers" />
        <StartTile look="flat" icon={BriefcaseBusiness} label={t("easy.guided.start_jobs")} tone="green" disabled={act.pending} busy={act.starting === "jobs"} onClick={() => act.start("jobs")} data-guided-start="jobs" data-tour="start-jobs" />
        <StartTile look="flat" icon={Plus} label={t("easy.guided.home.post")} tone="yellow" disabled={act.pending} onClick={act.post} data-guided-start="post" data-tour="post" />
      </div>

      <QuickLinks mode={mode} counts={counts} />

      {latest}

      {introSeen ? (
        <div className="flex justify-center">
          <ChatIntro seen />
        </div>
      ) : null}
    </div>
  );
}

/** Tezkor bo'limlar — mavjud sahifalar (qidiruv natijalari, talabalar, ustalar); hammasi oddiy havola */
function QuickLinks({ mode, counts }: { mode: QuickMode; counts: QuickCounts | null }) {
  const { t } = useT();
  const everywhere = { region: null, district: null };
  const seek = Object.fromEntries(seekerQuickFilters(everywhere).map((f) => [f.key, f.href]));
  const hire = Object.fromEntries(employerQuickFilters(everywhere).map((f) => [f.key, f.href]));
  const all: { key: string; href: string; label: string; icon: LucideIcon }[] =
    mode === "jobs"
      ? [
          { key: "new", href: findHref(EMPTY_FIND, { mode: "jobs", any: true, region: "all" }), label: t("welcome.market.q_new"), icon: Sparkles },
          { key: "daily", href: seek.daily!, label: t("easy.sections.daily"), icon: CalendarClock },
          { key: "students", href: "/students", label: t("easy.guided.home.students"), icon: GraduationCap },
          { key: "masters", href: "/ustalar", label: t("masters.name"), icon: Hammer },
          { key: "remote", href: seek.remote!, label: t("easy.sections.remote"), icon: Laptop },
        ]
      : [
          { key: "workers", href: findHref(EMPTY_FIND, { mode: "workers", any: true, region: "all" }), label: t("easy.sections.all_workers"), icon: UsersRound },
          { key: "experienced", href: hire.experienced!, label: t("easy.sections.experienced"), icon: Award },
          { key: "near", href: hire.near!, label: t("easy.sections.near_workers"), icon: MapPin },
          { key: "masters", href: "/ustalar", label: t("masters.name"), icon: Hammer },
        ];
  // "Universal ustalar" hozircha yashirin (ega, 2026-11-24); e'loni yo'q bo'lim — ko'rsatilmaydi, bori — soni bilan (2026-11-30)
  const links = (MASTERS_ENABLED ? all : all.filter((l) => l.key !== "masters"))
    .map((l) => ({ ...l, chip: quickChip(counts, l.key) }))
    .filter((l) => !l.chip.hidden);
  return (
    <nav aria-label={t("easy.guided.home.quick_label")}>
      <ul className="flex flex-wrap gap-2" data-home-quick>
        {links.map((l) => (
          <li key={l.key} className="flex min-w-0">
            <Link
              href={l.href}
              prefetch={false}
              className="press inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm font-semibold text-foreground hover:border-primary/50 hover:text-primary-ink"
              data-track="entry_quick"
              data-track-to={l.key}
            >
              <l.icon className="size-4 shrink-0 text-primary-ink" aria-hidden />
              <span className="min-w-0 [overflow-wrap:anywhere]">{l.label}</span>
              {l.chip.count !== null ? <span className="shrink-0 font-semibold text-muted-foreground" data-home-quick-count>· {l.chip.count}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
