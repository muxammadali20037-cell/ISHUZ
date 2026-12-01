"use client";

import { useState, useTransition } from "react";
import { BriefcaseBusiness, UsersRound } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { callAction } from "@/lib/action-call";
import { ConfirmDialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { chooseMode } from "../actions";
import type { AppMode } from "../mode";

/**
 * Rejim almashtirgich ("Ish izlovchi" | "Ish beruvchi"): boshqa rejim faqat tasdiqlangandan keyin yoqiladi —
 * tasodifan bosib, boshqa bo'limga kirib qolish bo'lmaydi.
 */
export function ModeSwitch({ mode, className }: { mode: AppMode; className?: string }) {
  const { t } = useT();
  const [ask, setAsk] = useState<AppMode | null>(null);
  const [pending, start] = useTransition();
  const items = [
    { mode: "worker" as const, icon: BriefcaseBusiness, label: t("easy.mode.worker_short") },
    { mode: "employer" as const, icon: UsersRound, label: t("easy.mode.employer_short") },
  ];
  const confirm = () =>
    start(async () => {
      if (!ask) return;
      const res = await callAction(() => chooseMode(ask));
      if (!res.ok) {
        toast.error(t("common.errors.generic"));
        return;
      }
      // sahifa server amali javobida o'zi yangilanadi (cookie o'zgardi) — router.refresh() kerak emas
      setAsk(null);
    });

  return (
    <>
      <div role="radiogroup" aria-label={t("easy.mode.switch_label")} data-tour="role" className={cn("inline-grid w-full max-w-sm grid-cols-2 gap-1 rounded-full border border-border bg-secondary p-1 sm:w-auto", className)}>
        {items.map((it) => {
          const on = it.mode === mode;
          return (
            <button
              key={it.mode}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => (on ? undefined : setAsk(it.mode))}
              data-track="mode_switch"
              data-track-to={it.mode}
              className={cn(
                // 5.0: kulrang "pill" ichida — tanlangani oq fonli, ko'k matnli, soyali
                "flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors max-[339px]:px-1",
                on ? "bg-card text-primary-ink shadow-card" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {/* tor ekranda ikonka joy olmasin — yozuv to'liq ko'rinsin ("Работодатель" 360 px da kesilardi) */}
              <it.icon className="size-4 shrink-0 max-[339px]:hidden max-[379px]:[:lang(ru)_&]:hidden" aria-hidden /> <span className="truncate">{it.label}</span>
            </button>
          );
        })}
      </div>
      <ConfirmDialog
        open={ask !== null}
        onOpenChange={(open) => (open ? undefined : setAsk(null))}
        title={ask === "employer" ? t("easy.mode.to_employer_title") : t("easy.mode.to_worker_title")}
        description={ask === "employer" ? t("easy.mode.to_employer_desc") : t("easy.mode.to_worker_desc")}
        confirmLabel={t("easy.mode.confirm")}
        cancelLabel={t("easy.mode.cancel")}
        onConfirm={confirm}
        loading={pending}
      />
    </>
  );
}
