"use client";

import type { ReactNode } from "react";
import { lazyMenu, type LazyTriggerProps } from "@/components/ui/lazy-menu";
import { UserMenuTriggerBody, userMenuTriggerClass, type UserMenuVariant } from "./user-menu-trigger";

type UserMenuProps = {
  name: string;
  roles: string[];
  activeRole: string | null;
  avatar: ReactNode;
  /** "sidebar" — to'q ko'k yon menyu pastidagi foydalanuvchi kartasi (ism, rejim) */
  variant?: UserMenuVariant;
  subtitle?: string;
};

/** Haqiqiy menyu (Radix) yuklanguncha — aynan shunday tugma; bosilsa menyu yuklanib, ochiq holda chiqadi */
function UserMenuTrigger({ name, avatar, variant = "default", subtitle, onActivate, onIntent }: UserMenuProps & LazyTriggerProps) {
  return (
    <button type="button" aria-haspopup="menu" aria-expanded={false} data-state="closed" className={userMenuTriggerClass(variant)} aria-label={name} onPointerEnter={onIntent} onPointerDown={onIntent} onFocus={onIntent} onClick={onActivate}>
      <UserMenuTriggerBody variant={variant} avatar={avatar} name={name} subtitle={subtitle} />
    </button>
  );
}

/** Foydalanuvchi menyusi (profil, sozlamalar, rejim, chiqish). Admin panel bu menyuda yo'q: u alohida hostda (ADMIN_HOST) ochiladi */
export const UserMenu = lazyMenu<UserMenuProps>(() => import("./user-menu-real").then((m) => m.default), UserMenuTrigger);
