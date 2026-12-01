"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Menu, Sparkles, Wrench } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { MASTERS_ENABLED } from "@/features/masters/flags";

/** Mehmon (rejim tanlanmagan) uchun sayt bo'limlari; "Xizmatlar" — faqat to'lovlar yoqilgan bo'lsa (/pricing) */
export interface SiteNavConfig {
  pricing: boolean;
  /** "Ro'yxatdan o'tish": rol → telefon → profil (mavjud kirish oqimi) */
  registerHref: string;
}

/**
 * Sayt menyusi (2026-10-31 auditi, egasining spetsifikatsiyasi): Ish qidirish · Kompaniyalar · Kasblar · Ish beruvchilar uchun.
 * "Bosh sahifa" — logotip; "Biz haqimizda", "Yordam", narxlar — footer va telefon menyusida. "Ish qidirish" — to'liq filtrli
 * ro'yxat (/jobs), "Kasblar" — suratli kasblar katalogi (/kasblar, 2026-11-05); bosqichli tanlash (/search) — undan va qidiruvdan.
 */
type Key = "jobs" | "companies" | "professions" | "employers";

function items(): { key: Key; href: string }[] {
  return [
    { key: "jobs", href: "/jobs" },
    { key: "companies", href: "/companies" },
    { key: "professions", href: "/kasblar" },
    { key: "employers", href: "/for-employers" },
  ];
}

function activeKey(pathname: string, mode: string | null): Key | null {
  if (pathname.startsWith("/jobs") || pathname.startsWith("/students")) return "jobs";
  if (pathname.startsWith("/companies") || pathname.startsWith("/company/")) return "companies";
  if (pathname.startsWith("/kasblar") || (pathname.startsWith("/search") && mode !== "workers")) return "professions";
  if (pathname.startsWith("/for-employers") || pathname.startsWith("/workers") || pathname.startsWith("/listing") || (pathname.startsWith("/search") && mode === "workers"))
    return "employers";
  return null;
}

const LABEL: Record<Key, string> = {
  jobs: "common.site.nav_find_jobs",
  companies: "common.site.nav_companies",
  professions: "common.site.nav_professions",
  employers: "common.site.nav_for_employers",
};

/** "Universal ustalar" — alohida mini-ilova (turkuaz), sayt bo'limlaridan ajralib turadi */
function MastersLink() {
  const { t } = useT();
  return (
    <Link
      href="/ustalar"
      data-track="site_nav"
      data-track-to="masters"
      data-masters-entry
      aria-label={t("masters.name")}
      title={t("masters.name")}
      className="theme-masters ml-1 flex min-h-11 min-w-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-primary-soft px-2.5 text-sm font-semibold text-primary-ink ring-1 ring-primary/30 transition-colors hover:ring-primary/60"
    >
      {/* faqat belgi: to'rt bo'lim va "AI" bilan bir qatorga barcha tillarda sig'ishi uchun (kirill va ruscha nomlar uzunroq).
          To'liq nom — aria-label va title; nomli havola — telefon menyusida va sahifa pastki qismida */}
      <Wrench className="size-4" aria-hidden />
    </Link>
  );
}

function DesktopLinks({ mode }: { mode: string | null }) {
  const { t } = useT();
  const pathname = usePathname();
  const active = activeKey(pathname, mode);
  return (
    <ul className="flex items-center gap-1">
      {items().map((it) => (
        <li key={it.key}>
          <Link
            href={it.href}
            data-track="site_nav"
            data-track-to={it.key}
            aria-current={active === it.key ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center whitespace-nowrap rounded-md px-2.5 text-sm font-medium transition-colors",
              active === it.key ? "text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {t(LABEL[it.key])}
          </Link>
        </li>
      ))}
      {/* "AI yordamchi" — suhbat oynasi (/ai): bo'limlardan keyin, ko'k belgi bilan */}
      <li>
        <Link
          href="/ai"
          data-track="ai_entry"
          data-track-to="site"
          data-ai-entry
          aria-current={pathname === "/ai" ? "page" : undefined}
          aria-label={t("easy.aiws.nav.ai")}
          title={t("easy.aiws.nav.ai")}
          className="ml-1 flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-md bg-ai-soft px-2.5 text-sm font-semibold text-ai ring-1 ring-ai/30 transition-colors hover:ring-ai/60"
        >
          {/* to'rt bo'lim bilan bir qatorga sig'ishi uchun qisqa nom ("AI"); to'liq nom — aria-label va title */}
          <Sparkles className="ai-twinkle size-4" aria-hidden /> {t("easy.nav.tab_ai")}
        </Link>
      </li>
      {/* lg–xl (1024–1279): joy yetmaydi — "Universal ustalar" bu qatorda xl dan (hozircha yashirin — MASTERS_ENABLED) */}
      {MASTERS_ENABLED ? (
        <li className="max-xl:hidden">
          <MastersLink />
        </li>
      ) : null}
    </ul>
  );
}

function ModeAware() {
  const mode = useSearchParams().get("mode");
  return <DesktopLinks mode={mode} />;
}

/** Kompyuter (lg+): sayt bo'limlari. Faol bo'lim belgilanadi */
export function SiteNavLinks() {
  const { t } = useT();
  return (
    // lg+ (≥1024): to'rt bo'lim matn bilan sig'adi; undan tor — telefon menyusi (SiteMenu)
    <nav aria-label={t("common.site.nav_label")} className="hidden lg:block">
      {/* useSearchParams statik sahifalarda Suspense talab qiladi; kutish paytida — rejimsiz holat */}
      <Suspense fallback={<DesktopLinks mode={null} />}>
        <ModeAware />
      </Suspense>
    </nav>
  );
}

/** Telefon va planshetda (lg dan tor): sayt bo'limlari menyusi. Pastki menyu (ilova bo'limlari) o'z joyida qoladi */
export function SiteMenu({ pricing, registerHref }: SiteNavConfig) {
  const { t } = useT();
  // "Ish qidirish" — pastki menyuda bor; bu yerda qolgan bo'limlar + biz haqimizda, narxlar (yoqilgan bo'lsa), yordam
  const extra = items().filter((it) => it.key !== "jobs");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("common.site.menu")}>
          <Menu className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[13rem]">
        {extra.map((it) => (
          <DropdownMenuItem key={it.key} asChild className="min-h-11 text-base font-semibold">
            <Link href={it.href}>{t(LABEL[it.key])}</Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem asChild className="min-h-11 text-base font-semibold text-primary-ink focus:text-primary-ink">
          <Link href="/ai" data-track="ai_entry" data-track-to="site_menu">
            <Sparkles className="ai-twinkle size-4" aria-hidden /> {t("easy.aiws.nav.ai")}
          </Link>
        </DropdownMenuItem>
        {MASTERS_ENABLED ? (
          <DropdownMenuItem asChild className="theme-masters min-h-11 text-base font-semibold text-primary-ink">
            <Link href="/ustalar" data-track="site_nav" data-track-to="masters" data-masters-entry>
              <Wrench className="size-4" aria-hidden /> {t("masters.name")}
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem asChild className="min-h-11 text-base font-semibold">
          <Link href="/about">{t("common.site.nav_about")}</Link>
        </DropdownMenuItem>
        {pricing ? (
          <DropdownMenuItem asChild className="min-h-11 text-base font-semibold">
            <Link href="/pricing">{t("common.site.nav_services")}</Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem asChild className="min-h-11 text-base font-semibold">
          <Link href="/help">{t("common.site.nav_help")}</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="min-h-11 text-base font-bold text-primary-ink focus:text-primary-ink">
          <Link href="/post/vacancy" data-track="home_post_vacancy" data-track-to="site_menu">
            {t("common.site.post_job")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-11 text-base font-semibold">
          <Link href={registerHref}>{t("common.site.register")}</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
