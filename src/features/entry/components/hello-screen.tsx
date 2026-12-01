import { BriefcaseBusiness, UsersRound } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import type { AppMode } from "@/features/mode/mode";
import { saveHello } from "../actions";
import { EntryHeading, EntryScreen } from "./entry-screen";
import { HelloSubmit } from "./hello-submit";

/**
 * Kirgandan keyingi yagona oyna (ega, 2026-12-01: "kirish juda qiyin — 1 ta oynada kichik amaliyot bilan; familiya shartmas,
 * nomer ham majburiy emas — majburiy e'lon joylashda"). Ism (Google/Telegram'dan tayyor) va rol — bitta "Davom etish".
 * Anketa, familiya, telefon yo'q. JS'siz ham ishlaydi (oddiy forma, server action).
 */
export async function HelloScreen({ firstName, mode, next, error }: { firstName: string; mode: AppMode | null; next: string | null; error: string | null }) {
  const { t } = await getT();
  const roles = [
    { value: "worker" as const, icon: BriefcaseBusiness, label: t("easy.guided.start_jobs") },
    { value: "employer" as const, icon: UsersRound, label: t("easy.guided.start_workers") },
  ];
  const errorText = error === "name" ? t("welcome.entry.hello.error_name") : error === "mode" ? t("welcome.entry.hello.error_mode") : error ? t("welcome.entry.hello.error_save") : null;
  return (
    <form action={saveHello} className="contents" data-hello-form>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <EntryScreen className="sm:max-w-md" footer={<HelloSubmit label={t("welcome.entry.hello.continue")} />}>
        <EntryHeading className="pt-6" title={t("welcome.entry.hello.title")} subtitle={t("welcome.entry.hello.subtitle")} />
        {errorText ? (
          <p className="mt-5 rounded-xl bg-destructive/10 p-3 text-center text-sm font-medium text-destructive" role="alert">
            {errorText}
          </p>
        ) : null}
        <Field className="mt-8" label={t("welcome.entry.hello.name_label")} htmlFor="hello-name">
          <Input id="hello-name" name="first_name" defaultValue={firstName} required minLength={2} maxLength={60} autoComplete="given-name" placeholder={t("welcome.entry.hello.name_placeholder")} className="h-13 text-lg" />
        </Field>
        <fieldset className="mt-6">
          <legend className="mb-2 text-sm font-medium text-foreground">{t("welcome.entry.hello.role_label")}</legend>
          <div className="grid grid-cols-2 gap-2.5">
            {roles.map((r) => (
              <label
                key={r.value}
                className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-card px-3 py-4 text-center text-base font-semibold transition-colors hover:border-primary/50 has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:checked]:text-primary-ink has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
                data-hello-role={r.value}
              >
                <input type="radio" name="mode" value={r.value} defaultChecked={mode === r.value} required className="sr-only" />
                <r.icon className="size-7" aria-hidden />
                {r.label}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="mt-6 text-center text-sm text-muted-foreground" data-hello-phone-note>
          {t("welcome.entry.hello.phone_note")}
        </p>
      </EntryScreen>
    </form>
  );
}
