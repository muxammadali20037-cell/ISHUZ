import type { ReactNode } from "react";
import { ChevronDown, ChevronsUpDown } from "lucide-react";

export type UserMenuVariant = "default" | "sidebar";

/** Foydalanuvchi menyusi tugmasi — oddiy (yuklanguncha) va haqiqiy (Radix) holatda bir xil ko'rinadi */
export function userMenuTriggerClass(variant: UserMenuVariant = "default"): string {
  return variant === "sidebar"
    ? "flex min-h-12 w-full items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-navy-foreground/5"
    : "flex min-h-11 items-center gap-1 rounded-md p-1.5 hover:bg-secondary";
}

export function UserMenuTriggerBody({ variant = "default", avatar, name, subtitle }: { variant?: UserMenuVariant; avatar: ReactNode; name: string; subtitle?: string }) {
  if (variant === "sidebar") {
    return (
      <>
        {avatar}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sub font-medium text-navy-foreground">{name}</span>
          {subtitle ? <span className="block truncate text-xs text-navy-muted/70">{subtitle}</span> : null}
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-navy-muted/70" aria-hidden />
      </>
    );
  }
  return (
    <>
      {avatar}
      <ChevronDown className="hidden size-4 text-muted-foreground sm:block" />
    </>
  );
}
