import type { ReactNode } from "react";
import { getT } from "@/lib/i18n/server";
import type { AppMode } from "@/features/mode/mode";
import { EntryBack, EntryHeading, EntryScreen } from "./entry-screen";
import { RolePicker } from "./role-picker";

/**
 * Rol tanlash: /start/rol va har kirishning birinchi qadami (/auth) — bitta ko'rinish, rasmsiz ikki savol-karta
 * (ega, 2026-11-20). Tanlovdan so'ng `next` ga (kirish usuli yoki oqimning keyingi qadami).
 */
export async function RoleScreen({
  mode,
  next,
  backHref,
  error,
  welcome = false,
  aside,
}: {
  mode: AppMode | null;
  next: string;
  backHref: string;
  error?: boolean;
  /** xush kelibsiz ekranidagi "Boshlash"dan (02 → 04) */
  welcome?: boolean;
  /** kirish oqimida — kompyuterdagi chap brend paneli */
  aside?: ReactNode;
}) {
  const { t, locale } = await getT();
  return (
    <EntryScreen aside={aside} className={aside ? "sm:max-w-2xl lg:max-w-md" : "sm:max-w-2xl"} left={<EntryBack href={backHref} label={t("common.actions.back")} />}>
      <EntryHeading className="pt-2" title={t("welcome.entry.role.title")} subtitle={t("welcome.entry.role.subtitle")} />
      {error ? (
        <p className="mt-4 rounded-xl bg-destructive/10 p-3 text-center text-sm font-medium text-destructive" role="alert">
          {t("welcome.entry.role.error")}
        </p>
      ) : null}
      <RolePicker initial={mode} next={next} welcome={welcome ? { locale } : null} />
    </EntryScreen>
  );
}
