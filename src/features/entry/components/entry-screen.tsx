import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Kirish oqimi ekranlari uchun umumiy qolip (mobil ilova kabi): tepada — orqaga / o'tkazib yuborish, o'rtada — asosiy mazmun,
 * pastda — asosiy tugma (yopishqoq, safe-area va klaviatura ustida). Kompyuterda — markazdagi telefon kengligidagi karta.
 * Pastki menyu va sayt sarlavhasi yo'q: foydalanuvchi bitta ishga e'tibor beradi.
 *
 * `aside` (kirish oqimi, 2026-11-30): katta ekranda (lg+) chapda to'q brend paneli, o'ngda — shu karta (balandligi mazmunga
 * qarab, markazda). Telefon va planshetda panel ko'rinmaydi — ko'rinish avvalgidek.
 */
export function EntryScreen({
  left,
  right,
  footer,
  children,
  className,
  aside,
}: {
  left?: ReactNode;
  right?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  /** katta ekrandagi chap panel (EntryAside) */
  aside?: ReactNode;
}) {
  const screen = (
    <div className={cn("flex min-h-dvh flex-col bg-background sm:items-center sm:justify-center sm:bg-secondary sm:py-8", aside && "lg:bg-background lg:px-10 lg:py-12")}>
      <div
        className={cn(
          "flex w-full flex-1 flex-col pt-[max(0.5rem,var(--safe-top))] sm:max-w-md sm:flex-none sm:rounded-2xl sm:border sm:border-border sm:bg-background sm:shadow-sm",
          "sm:min-h-[min(760px,calc(100dvh-4rem))]",
          aside && "lg:min-h-0 lg:bg-card lg:pb-8",
          className,
        )}
      >
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 px-2">
          <div className="flex min-w-11 items-center">{left}</div>
          <div className="flex min-w-11 items-center justify-end">{right}</div>
        </header>
        <main className="flex min-h-0 flex-1 flex-col px-5">{children}</main>
        {footer ? (
          <div className={cn("sticky bottom-0 z-10 bg-background px-5 pb-[max(1rem,var(--safe-bottom))] pt-3 sm:rounded-b-2xl", aside && "lg:bg-card")}>{footer}</div>
        ) : null}
      </div>
    </div>
  );
  if (!aside) return screen;
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hero-navy hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:overflow-y-auto">{aside}</aside>
      {screen}
    </div>
  );
}

/** Tepadagi "orqaga" — 44×44 bosish maydoni */
export function EntryBack({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} aria-label={label} className="inline-flex size-11 items-center justify-center rounded-xl text-foreground hover:bg-secondary">
      <ChevronLeft className="size-6" aria-hidden />
    </Link>
  );
}

/** Ekran sarlavhasi va izohi (markazda) */
export function EntryHeading({ title, subtitle, className }: { title: string; subtitle?: string; className?: string }) {
  return (
    <div className={cn("text-center", className)}>
      <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">{title}</h1>
      {subtitle ? <p className="mx-auto mt-2 max-w-xs text-base leading-relaxed text-muted-foreground">{subtitle}</p> : null}
    </div>
  );
}

/** Ekran tepasidagi belgi (globus, telefon, xat...) — tekis ko'k "ilova belgisi" */
export function EntryIcon({ children }: { children: ReactNode }) {
  return (
    <span className="mx-auto flex size-20 items-center justify-center rounded-2xl bg-primary text-primary-foreground [&_svg]:size-10" aria-hidden>
      {children}
    </span>
  );
}
