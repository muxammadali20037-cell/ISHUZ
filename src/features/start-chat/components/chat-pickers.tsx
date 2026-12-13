"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, ChevronUp, LayoutGrid, Loader2, MapPin } from "lucide-react";
import { CategoryIcon } from "@/components/shared/category-icon";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { chatProfessions, type ChatProfession } from "../actions";

/** Chatdagi tanlov tugmasi (viloyat, kasb, "aynan qaysi biri") — korporativ: to'rtburchak, ingichka chiziq */
export interface PickItem {
  key: string;
  label: string;
  onClick: () => void;
  /** guruh sarlavhasi ("Chet tillari") — "Hammasi" ochilganda shu bo'yicha guruhlanadi */
  group?: string | null;
  /** qator boshidagi belgi (ro'yxat ko'rinishi) — kasb kategoriyasi */
  icon?: ReactNode;
}

const FIRST = 3;

export function PickButton({ item, icon, attr }: { item: PickItem; icon?: ReactNode; attr: string }) {
  return (
    <button
      type="button"
      onClick={item.onClick}
      className="press flex min-h-11 max-w-full items-center gap-1.5 rounded-lg border border-border-strong bg-card px-3.5 py-2 text-left text-sm font-semibold text-foreground shadow-sm hover:border-primary/50 hover:bg-primary-soft/40"
      {...{ [`data-${attr}`]: item.key }}
    >
      {icon}
      <span className="min-w-0 [overflow-wrap:anywhere]">{item.label}</span>
    </button>
  );
}

function Row({ items, icon, attr }: { items: PickItem[]; icon?: ReactNode; attr: string }) {
  return (
    <ul className="flex flex-wrap gap-2" {...{ [`data-${attr}s`]: "" }}>
      {items.map((it) => (
        <li key={it.key} className="flex max-w-full">
          <PickButton item={it} icon={icon} attr={attr} />
        </li>
      ))}
    </ul>
  );
}

/**
 * Ro'yxat ko'rinishi (ega, 2026-12-12: "oldingisi tursin, tuzilishi o'zgarsin" → "Ro'yxat, bir ustun"): har tanlov alohida
 * qator, o'ngda strelka, oralarida ingichka chiziq; oxirgi qator — "Hammasini ko'rish" (bo'lsa).
 */
/** ro'yxatdagi belgilar foni — mayin, navbat bilan (ega, 2026-12-12 namunasi: har qatorda o'z rangli belgisi) */
const ROW_TONES = [
  "bg-primary-soft text-primary-ink",
  "bg-success-soft text-success",
  "bg-highlight-soft text-highlight-soft-foreground",
  "bg-info-soft text-info",
  "bg-warning-soft text-warning-foreground",
];

function ListRows({ items, attr, icon, tail }: { items: PickItem[]; attr: string; icon?: ReactNode; tail?: ReactNode }) {
  return (
    // ega (2026-12-12, namuna rasmi): "mayin" — oq karta, yumshoq soya; har tanlov alohida yumaloq qator, boshida rangli belgi
    <div className="rounded-2xl bg-card p-2.5 shadow-md ring-1 ring-border/60" data-choice-card>
      <ul className="space-y-2" data-choice-list {...{ [`data-${attr}s`]: "" }}>
        {items.map((it, i) => (
          <li key={it.key}>
            <button
              type="button"
              onClick={it.onClick}
              className="press flex min-h-14 w-full items-center gap-3 rounded-xl border border-border/80 bg-card px-3 py-2.5 text-left text-base font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-primary-soft/40"
              {...{ [`data-${attr}`]: it.key }}
            >
              {it.icon ?? icon ? (
                <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", ROW_TONES[i % ROW_TONES.length])} aria-hidden>
                  {it.icon ?? icon}
                </span>
              ) : null}
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{it.label}</span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </li>
        ))}
        {tail ? <li>{tail}</li> : null}
      </ul>
    </div>
  );
}

/**
 * Tanlov: avval 3 tasi, "Hammasini ko'rish · N ta" — hammasi (guruh bo'lsa — guruhlab). Ega (2026-12-13, skrinshot): "2 ta
 * qidiruv tugmasi — tepadagini olib tashla, hamma joydan": ro'yxat ostidagi alohida qidiruv maydoni yo'q. Ro'yxatda yo'g'ini
 * pastdagi yozish maydoniga yozadi — chat o'zi tushunadi (kasb, viloyat, «aynan qaysi biri»).
 */
export function ChoicePicker({
  items,
  attr,
  icon,
  moreLabel,
  featured,
  list = false,
}: {
  items: PickItem[];
  attr: string;
  icon?: ReactNode;
  /** "Hammasini ko'rish · {count} ta" */
  moreLabel?: (count: number) => string;
  /** yopiq holatda ko'rinadigan 3 tasi (bo'lmasa — ro'yxat boshidagi 3 tasi); masalan, har yo'nalishdan bittadan */
  featured?: PickItem[];
  /** ro'yxat ko'rinishi: bir ustun, har biri alohida qator (2026-12-12) */
  list?: boolean;
}) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const groups = useMemo(() => {
    if (!items.some((i) => i.group)) return null;
    const out: { title: string | null; items: PickItem[] }[] = [];
    for (const it of items) {
      const g = it.group ?? null;
      const last = out.at(-1);
      if (last && last.title === g) last.items.push(it);
      else out.push({ title: g, items: [it] });
    }
    return out;
  }, [items]);
  const hidden = items.length - FIRST;
  // yopiq holatdagi 3 tasi: tanlanganlari (bo'lsa), yetmasa — ro'yxat boshidan
  const collapsed = featured?.length ? [...featured, ...items.filter((i) => !featured.some((f) => f.key === i.key))].slice(0, FIRST) : items.slice(0, FIRST);

  const moreText = open ? t("easy.guided.pick_less") : (moreLabel ?? ((n) => t("easy.guided.pick_all", { count: n })))(items.length);
  const moreBtn = (inList: boolean) => (
    <button
      type="button"
      onClick={() => setOpen((v) => !v)}
      aria-expanded={open}
      className={cn(
        "press flex w-full items-center justify-between gap-2 text-primary-ink",
        inList ? "min-h-14 gap-3 rounded-xl bg-primary-soft px-3 py-2.5 text-base font-bold hover:bg-primary-soft/70" : "min-h-11 rounded-lg border border-border bg-card px-3.5 text-sm font-bold hover:bg-primary-soft/40",
      )}
      data-choice-all
    >
      {inList ? (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-card text-primary-ink" aria-hidden>
          <LayoutGrid className="size-5" />
        </span>
      ) : null}
      <span className={inList ? "min-w-0 flex-1 text-left" : undefined}>{moreText}</span>
      {open ? <ChevronUp className={inList ? "size-5" : "size-4"} aria-hidden /> : <ChevronDown className={inList ? "size-5" : "size-4"} aria-hidden />}
    </button>
  );

  if (list) {
    return (
      <div className="space-y-2.5" data-choice-picker={attr}>
        <ListRows items={open ? items : collapsed} attr={attr} icon={icon} tail={hidden > 0 ? moreBtn(true) : undefined} />
      </div>
    );
  }

  return (
    <div className="space-y-2.5" data-choice-picker={attr}>
      {open && groups ? (
        groups.map((g, i) => (
          <div key={g.title ?? i} className="space-y-2">
            {g.title ? <p className="px-1 text-sm font-semibold text-muted-foreground">{g.title}</p> : null}
            <Row items={g.items} icon={icon} attr={attr} />
          </div>
        ))
      ) : (
        <Row items={open ? items : collapsed} icon={icon} attr={attr} />
      )}
      {hidden > 0 ? moreBtn(false) : null}
    </div>
  );
}

export const PlaceIcon = <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden />;

const popularCache = new Map<string, Promise<ChatProfession[]>>();

/**
 * Server sahifa bilan birga yuborgan ommabop kasblar (/chat?start=…): ro'yxat birinchi chizishdayoq tayyor — kutish belgisi va
 * serverga alohida so'rov yo'q (tezlik, 2026-12-12)
 */
export const InitialProfessions = createContext<Partial<Record<"jobs" | "workers", ChatProfession[]>>>({});

/**
 * Kasb tanlash (chatda): ommabop kasblar (avval 3 tasi). Ro'yxatda yo'g'i — pastdagi yozish maydoniga yoziladi (yozilgan
 * so'z butun kasblar daraxtidan tushuniladi).
 */
/**
 * `lead` — ro'yxat boshidagi qo'shimcha tanlov ("Hamma ishlar" / "Hamma ishchilar": kasbsiz qidiruv — ega, 2026-11-22:
 * "«ish kerak», «работа» deb yozsa ham natija topilsin"); e'lon berishda yo'q
 */
export function ProfessionChoices({
  mode,
  onPick,
  attr = "guided-prof",
  lead,
  list: asList = false,
}: {
  mode: "jobs" | "workers";
  onPick: (p: ChatProfession) => void;
  attr?: string;
  lead?: PickItem;
  /** ro'yxat ko'rinishi (bir ustun) — qidiruvdagi "Kasbingiz qanday?" / "Qanday ishchi kerak?" (2026-12-12) */
  list?: boolean;
}) {
  const { t } = useT();
  const seed = useContext(InitialProfessions)[mode];
  const [list, setList] = useState<ChatProfession[] | null>(seed ?? null);
  useEffect(() => {
    if (seed) {
      if (!popularCache.has(mode)) popularCache.set(mode, Promise.resolve(seed));
      return;
    }
    let alive = true;
    let p = popularCache.get(mode);
    if (!p) {
      p = chatProfessions({ mode }).catch(() => []);
      popularCache.set(mode, p);
    }
    p.then((r) => alive && setList(r));
    return () => {
      alive = false;
    };
  }, [mode, seed]);
  const toItem = (p: ChatProfession): PickItem => ({ key: p.id, label: p.name, onClick: () => onPick(p), icon: asList ? <CategoryIcon name={p.icon} className="size-5" /> : undefined });
  if (!list) {
    return (
      <p className="inline-flex items-center gap-2 px-1 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden /> {t("easy.guided.thinking")}
      </p>
    );
  }
  const items = list.map(toItem);
  return (
    <ChoicePicker
      items={lead ? [lead, ...items] : items}
      attr={attr}
      moreLabel={(n) => t("easy.guided.pick_all", { count: lead ? n - 1 : n })}
      list={asList}
    />
  );
}

/** "Endi nima qilamiz?" va bo'sh ekrandagi katta tugma — ikki qatorli (asosiysi — to'ldirilgan rangda); `href` — havola */
export function NextOption({
  icon,
  title,
  sub,
  primary,
  href,
  className,
  ...rest
}: { icon: ReactNode; title: string; sub: string; primary?: boolean; href?: string; className?: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls = cn(
    "press flex min-h-16 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left shadow-sm",
    primary ? "border-primary bg-primary text-primary-foreground hover:bg-primary-hover" : "border-border-strong bg-card text-foreground hover:border-primary/50",
    className,
  );
  const inner = (
    <>
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg [&_svg]:size-5", primary ? "bg-primary-foreground/15" : "bg-primary-soft text-primary-ink")}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-extrabold leading-snug">{title}</span>
        <span className={cn("mt-0.5 block text-sm font-medium", primary ? "text-primary-foreground/80" : "text-muted-foreground")}>{sub}</span>
      </span>
    </>
  );
  if (href) {
    const data = Object.fromEntries(Object.entries(rest).filter(([k]) => k.startsWith("data-")));
    return (
      <Link href={href} className={cls} {...data}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" className={cls} {...rest}>
      {inner}
    </button>
  );
}
