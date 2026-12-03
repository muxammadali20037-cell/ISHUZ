"use client";

import Link from "next/link";
import { Menu, Sparkles, Wrench } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MASTERS_ENABLED } from "@/features/masters/flags";
import { SITE_NAV_LABEL, siteNavItems, type SiteNavConfig } from "./site-nav";

/** Sayt bo'limlari menyusi (haqiqiy, Radix) — site-nav.tsx uni kerak paytda yuklaydi */
/** Telefon va planshetda (lg dan tor): sayt bo'limlari menyusi. Pastki menyu (ilova bo'limlari) o'z joyida qoladi */
export default function SiteMenuReal({ pricing, registerHref, defaultOpen }: SiteNavConfig & { defaultOpen?: boolean }) {
  const { t } = useT();
  // "Ish qidirish" — pastki menyuda bor; bu yerda qolgan bo'limlar + biz haqimizda, narxlar (yoqilgan bo'lsa), yordam
  const extra = siteNavItems().filter((it) => it.key !== "jobs");
  return (
    <DropdownMenu defaultOpen={defaultOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("common.site.menu")}>
          <Menu className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[13rem]">
        {extra.map((it) => (
          <DropdownMenuItem key={it.key} asChild className="min-h-11 text-base font-semibold">
            <Link href={it.href}>{t(SITE_NAV_LABEL[it.key])}</Link>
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
