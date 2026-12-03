"use client";

import { useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Settings, User, Briefcase, Repeat } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { setActiveRole, signOut } from "@/features/auth/actions";
import { announceRoleSwitch } from "@/components/shared/role-switch-splash";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { callAction } from "@/lib/action-call";
import { UserMenuTriggerBody, userMenuTriggerClass } from "./user-menu-trigger";

/** Foydalanuvchi menyusi (haqiqiy, Radix) — user-menu.tsx uni kerak paytda yuklaydi. Admin panel bu menyuda yo'q: u alohida hostda (ADMIN_HOST) ochiladi */
export default function UserMenuReal({
  name,
  roles,
  activeRole,
  avatar,
  variant = "default",
  subtitle,
  defaultOpen,
}: {
  defaultOpen?: boolean;
  name: string;
  roles: string[];
  activeRole: string | null;
  avatar: ReactNode;
  /** "sidebar" — to'q ko'k yon menyu pastidagi foydalanuvchi kartasi (ism, rejim) */
  variant?: "default" | "sidebar";
  subtitle?: string;
}) {
  const { t } = useT();
  const router = useRouter();
  const [, startTransition] = useTransition();

  const switchRole = (role: "worker" | "employer") => {
    startTransition(async () => {
      const res = await callAction(() => setActiveRole(role));
      if (res.ok) announceRoleSwitch(role);
      router.push(role === "employer" ? "/employer" : "/");
      router.refresh();
    });
  };

  return (
    <DropdownMenu defaultOpen={defaultOpen}>
      <DropdownMenuTrigger className={userMenuTriggerClass(variant)} aria-label={name}>
        <UserMenuTriggerBody variant={variant} avatar={avatar} name={name} subtitle={subtitle} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align={variant === "sidebar" ? "start" : "end"} side={variant === "sidebar" ? "top" : undefined} className="w-56">
        <DropdownMenuLabel className="truncate text-sm font-semibold text-foreground">{name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile">
            <User /> {t("common.nav.profile")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings /> {t("common.nav.settings")}
          </Link>
        </DropdownMenuItem>
        {activeRole !== "employer" ? (
          <DropdownMenuItem onSelect={() => (roles.includes("employer") ? switchRole("employer") : router.push("/onboarding/employer"))}>
            <Briefcase /> {t("common.nav.switch_to_employer")}
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => (roles.includes("worker") ? switchRole("worker") : router.push("/onboarding/worker"))}>
            <Repeat /> {t("common.nav.switch_to_worker")}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onSelect={() => startTransition(() => signOut())}>
          <LogOut /> {t("common.nav.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
