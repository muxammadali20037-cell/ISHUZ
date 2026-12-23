import Link from "next/link";
import type { ReactNode } from "react";
import { LayoutList, Plus, Search, Wrench } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { getSession } from "@/features/auth/session";
import { cn } from "@/lib/utils";
import { Shell } from "@/components/shared/shell";

/**
 * "Xizmatlar" (avval "Universal ustalar" — alohida mini-ilova edi; ega, 2026-11-24: "chalkashtiryapti" deb yashirilgan).
 * 2026-12-16 (ega: "xizmatlarni taklif qilish ham qo'yish kerak… moslashtirib"): asosiy ilova qobig'i ichida — yuqori panel,
 * pastki menyu va "Orqaga" sayt bilan bir xil; tepada ixcham bo'lim qatori: nom (turkuaz belgi), qidiruv (kompyuterda),
 * "E'lon joylash", kabinet. Turkuaz rang faqat shu bo'lim ichida (`.theme-masters`).
 */
export async function MastersShell({
  children,
  search = true,
  post = true,
  bar = true,
  className,
}: {
  children: ReactNode;
  search?: boolean;
  /** bo'lim qatori (nom, joylash, kabinet) — e'lon joylash oynalarida yo'q: tepada faqat "Orqaga" va qadamlar (2026-12-16) */
  bar?: boolean;
  /** "E'lon joylash" tugmasi (forma sahifasida — yo'q) */ post?: boolean;
  className?: string;
}) {
  const [{ t }, session] = await Promise.all([getT(), getSession()]);
  const postHref = session ? "/ustalar/elon" : "/auth?next=%2Fustalar%2Felon";
  return (
    <Shell>
      <div className="theme-masters flex flex-1 flex-col" data-masters>
        {bar ? (
          <div className="border-b border-border bg-card" data-masters-bar>
            <div className="container-app flex min-h-14 items-center gap-2 py-1.5 sm:gap-3">
              <Link
                href="/ustalar"
                className="press flex min-h-11 min-w-0 items-center gap-2 rounded-xl pr-2 font-display text-lg font-bold tracking-tight text-primary-ink"
                data-masters-home
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground" aria-hidden>
                  <Wrench className="size-5" />
                </span>
                <span className="truncate">{t("masters.name")}</span>
              </Link>
              {search ? (
                <form action="/ustalar/qidiruv" method="get" role="search" className="hidden min-w-0 flex-1 md:block">
                  <label htmlFor="masters-q" className="sr-only">
                    {t("masters.search_label")}
                  </label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <input
                      id="masters-q"
                      name="q"
                      type="search"
                      placeholder={t("masters.search_placeholder")}
                      className="h-11 w-full rounded-xl border border-input bg-background pl-10 pr-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-ring/25"
                    />
                  </div>
                </form>
              ) : null}
              <span className="flex-1" />
              {post ? (
                <Link
                  href={postHref}
                  className="press inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-highlight px-3 text-sm font-bold text-highlight-foreground hover:bg-highlight-hover sm:gap-1.5 sm:px-4 sm:text-base"
                  data-masters-post
                >
                  {/* telefonda ham yozuv bilan (ega, 2026-11-15: "+ emas — «E'lon joylash» bo'lib ko'rinsin") */}
                  <Plus className="size-5" aria-hidden /> <span className="sm:hidden">{t("masters.post_short")}</span>
                  <span className="hidden sm:inline">{t("masters.post")}</span>
                </Link>
              ) : null}
              {session ? (
                <Link
                  href="/ustalar/kabinet"
                  className="press flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground"
                  aria-label={t("masters.cabinet")}
                  title={t("masters.cabinet")}
                  data-masters-cabinet
                >
                  <LayoutList className="size-5" aria-hidden />
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}
        <div className={cn("flex-1", className)}>{children}</div>
      </div>
    </Shell>
  );
}
