"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Briefcase, UserRound } from "lucide-react";
import { useT } from "@/lib/i18n/client";

/**
 * Rol almashganda (ish izlovchi ↔ ish beruvchi) yuqorida ixcham yozuv: "Siz ish beruvchi paneliga o'tdingiz" — joriy tilda,
 * 2.2 s. Ekranni to'smaydi: bosishlar ostidagi yangi panelga o'tadi (2026-12-15, ega: «qotmasin» — avval butun ekran 3 s
 * xira oyna bilan yopilardi, arzon telefonda kadrlar qotardi). Barcha almashtirish joylari (bosh sahifa kartalari,
 * foydalanuvchi menyusi, Sozlamalar) muvaffaqiyatdan keyin announceRoleSwitch() ni chaqiradi. Providers ildiz layoutda —
 * sahifa almashganda ham yashaydi.
 */
type Role = "worker" | "employer";
type Splash = { role: Role; id: number } | null;

const DURATION_MS = 2200;
let current: Splash = null;
const listeners = new Set<() => void>();

function emit(next: Splash) {
  current = next;
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function announceRoleSwitch(role: Role) {
  emit({ role, id: Date.now() });
}

export function RoleSwitchSplash() {
  const { t } = useT();
  const splash = useSyncExternalStore(subscribe, () => current, () => null);

  useEffect(() => {
    if (!splash) return;
    const id = window.setTimeout(() => {
      if (current?.id === splash.id) emit(null);
    }, DURATION_MS);
    return () => window.clearTimeout(id);
  }, [splash]);

  if (!splash) return null;
  const Icon = splash.role === "employer" ? Briefcase : UserRound;
  return (
    <div
      key={splash.id}
      role="status"
      aria-live="polite"
      data-role-splash={splash.role}
      className="role-splash pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top)+4.5rem)] z-[95] flex justify-center px-4"
    >
      <div className="role-splash-card flex max-w-md items-center gap-3 rounded-2xl px-4 py-3 shadow-md">
        <span className="role-splash-icon grid size-11 shrink-0 place-items-center rounded-full" aria-hidden>
          <Icon className="size-6" strokeWidth={2} />
        </span>
        <p className="role-splash-text text-lg font-bold leading-snug">{t(`common.role_switched.${splash.role}`)}</p>
      </div>
    </div>
  );
}
