import Link from "next/link";
import type { ReactNode } from "react";
import { Eye, MapPin, PhoneCall, PhoneOff, Pencil, UsersRound } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { formatDate } from "@/lib/format/date";
import { isCityRegion } from "@/lib/geo/city";
import { Button } from "@/components/ui/button";
import type { ListingState } from "@/features/post/types";
import type { MyMasterListing } from "@/features/masters/types";
import type { MyVacancy, MyWorkerListing } from "../queries";
import { masterBucket, vacancyBucket, workerBucket, type ListingBucket } from "../listing-buckets";
import { PayButton } from "./listing-actions";
import { ListingMenu } from "./listing-menu";
import { ModerationNotice } from "./moderation-notice";
import { StatusPill } from "./status-pill";

/** Haqiqiy holat → ko'rinish (faqat ommaga chiqqan e'lon "joylandi") */
function stateTone(s: ListingState): "ok" | "wait" | "off" {
  return s === "listed" || s === "active" ? "ok" : s === "moderation_pending" || s === "review" || s === "verification_pending" || s === "payment_required" || s === "phone_required" || s === "rejected" ? "wait" : "off";
}

function vacancyTone(s: MyVacancy["status"]): "ok" | "wait" | "off" {
  return s === "active" ? "ok" : s === "pending_review" || s === "draft" ? "wait" : "off";
}

const CHIP = "h-10 gap-1.5 rounded-xl px-3 text-sm font-semibold";
const CARD = "rounded-2xl border border-border/70 bg-card p-4 shadow-sm";
const GROUP = "px-1 text-sm font-semibold text-muted-foreground";

/**
 * Raqami ko'rinmaydigan eski e'lon (ega, 2026-11-20: "telefon nomerlar 100% ko'rinsin"): egasiga — sabab va yo'l.
 * "Tahrirlash" orqali qayta saqlansa raqam majburiy va doim ko'rinadi (yangi forma).
 */
function PhoneHiddenNotice({ text }: { text: string }) {
  return (
    <p role="status" data-phone-hidden className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning-soft px-3 py-2 text-sm font-medium text-foreground">
      <PhoneOff className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <span>{text}</span>
    </p>
  );
}

/** ishchi e'lonini tahrirlash manzili: asosiy — /post/worker, qolganlari — ?listing=<id> (0086); step — shu qadamdan */
function workerEditHref(w: MyWorkerListing, step?: number): string {
  const base = w.primary ? "/post/worker" : `/post/worker?listing=${w.id}`;
  return step ? `${base}${w.primary ? "?" : "&"}step=${step}` : base;
}

/**
 * Bitta e'lon kartasi (ega, 2026-12-14): nomi, joylashuvi, holati, ko'rishlar va murojaatlar soni, «⋮» menyu.
 * Kartaning bosh qismi e'lonning o'zini ochadi. Pastda — faqat shu holatda kerak bo'lgan bitta asosiy amal
 * (to'lash, arizalar, qoralamani davom ettirish) va eslatmalar.
 */
function ListingCard({
  kind,
  title,
  place,
  href,
  pill,
  stats,
  menu,
  children,
}: {
  kind: "worker" | "vacancy" | "master";
  title: string;
  place: string | null;
  href: string;
  pill: ReactNode;
  stats: ReactNode;
  menu: ReactNode;
  children?: ReactNode;
}) {
  return (
    <article className={CARD} data-my-listing={kind}>
      <div className="flex items-start gap-2">
        <Link href={href} className="press -m-1 min-w-0 flex-1 rounded-xl p-1 hover:bg-secondary/60" data-my-listing-open>
          <h3 className="line-clamp-2 text-lg font-bold leading-tight">{title}</h3>
          {place ? (
            <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{place}</span>
            </p>
          ) : null}
        </Link>
        {menu}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        {pill}
        {stats}
      </div>
      {children ? <div className="mt-3 space-y-2.5">{children}</div> : null}
    </article>
  );
}

async function Stats({ views, contacts }: { views: number; contacts: number | null }) {
  const { t } = await getT();
  return (
    <span className="flex items-center gap-3 text-sm text-muted-foreground" data-listing-stats>
      <span className="inline-flex items-center gap-1" data-listing-views={views}>
        <Eye className="size-4" aria-hidden /> {t("easy.cabinet.views", { count: views })}
      </span>
      {contacts !== null ? (
        <span className="inline-flex items-center gap-1" data-listing-contacts={contacts}>
          <PhoneCall className="size-4" aria-hidden /> {t("easy.cabinet.contacts", { count: contacts })}
        </span>
      ) : null}
    </span>
  );
}

/**
 * O'z e'lonlari tanlangan yorliqda («E'lonlarim», /cabinet/elonlar). Ega (2026-12-14, «Final UX redesign»):
 * har kartada nomi, joylashuvi, holati, ko'rishlar, murojaatlar va «⋮» boshqaruv menyusi (Tahrirlash · To'xtatish ·
 * Qayta faollashtirish · O'chirish). Avvalgi qatordagi kichik tugmalar (O'zgartirish · Topdim) menyuga ko'chdi.
 */
export async function MyListingsSection({
  bucket,
  workers,
  vacancies,
  paid,
  workerPaid = paid,
  masters,
}: {
  bucket: ListingBucket;
  /** 0086: o'zi haqidagi e'lonlar — bir nechta bo'lishi mumkin (asosiysi birinchi) */
  workers: MyWorkerListing[];
  vacancies: MyVacancy[];
  /** vakansiya joylash pullik */
  paid: boolean;
  /** ishchi e'loni pullik (0094; sukut — bepul) */
  workerPaid?: boolean;
  masters?: MyMasterListing[];
}) {
  const { t, name, locale } = await getT();
  const draft = bucket === "draft";
  return (
    <section className="space-y-5" aria-label={t("easy.cabinet.my_listings")} data-my-listings>
      {workers.length ? (
        <div className="space-y-2" data-my-workers>
          <h2 className={GROUP}>{workers.length > 1 ? t("easy.cabinet.group_self_many", { count: workers.length }) : t("easy.cabinet.group_self")}</h2>
          {workers.map((w) => {
            const b = workerBucket({ status: w.status, listedUntil: w.listedUntil, moderationState: w.moderation.state, paused: w.paused, completed: w.completed });
            const state = w.moderation.state;
            const place = w.regionName
              ? [name(w.regionName), w.districtName ? name(w.districtName) : t(isCityRegion({ slug: w.regionSlug, name_uz: w.regionName?.name_uz }) ? "easy.card.city_wide" : "easy.card.region_wide")].join(" · ")
              : null;
            const title = w.headline || t("easy.cabinet.draft_untitled");
            const pill = !w.completed ? (
              <StatusPill size="sm" tone="wait">{t("easy.cabinet.status.unfinished")}</StatusPill>
            ) : b === "paused" ? (
              <StatusPill size="sm" tone="off">{t("easy.cabinet.status.paused_worker")}</StatusPill>
            ) : (
              <StatusPill size="sm" tone={b === "finished" ? "off" : stateTone(state)}>
                {state === "listed"
                  ? w.listedUntil && workerPaid
                    ? t("easy.cabinet.status.listed_until", { date: formatDate(w.listedUntil, locale) })
                    : t("easy.cabinet.status.listed")
                  : ["moderation_pending", "review", "rejected", "payment_required", "phone_required"].includes(state)
                    ? t(`easy.cabinet.status.${state}`)
                    : b === "draft"
                      ? t("easy.cabinet.status.draft")
                      : w.listedUntil && new Date(w.listedUntil) <= new Date()
                        ? t("easy.cabinet.status.expired")
                        : t("easy.cabinet.status.closed")}
              </StatusPill>
            );
            return (
              <div key={w.id} data-my-worker={w.id}>
                <ListingCard
                  kind="worker"
                  title={title}
                  place={place}
                  href={w.completed ? `/listing/${w.id}` : workerEditHref(w)}
                  pill={pill}
                  stats={w.completed ? <Stats views={w.views} contacts={w.contacts} /> : null}
                  menu={
                    <ListingMenu
                      kind="worker"
                      id={w.id}
                      title={title}
                      bucket={b}
                      viewHref={w.completed ? `/listing/${w.id}` : undefined}
                      editHref={workerEditHref(w)}
                      canPause={w.status === "listed"}
                      canResume={w.completed && (b === "paused" || b === "finished")}
                      finish={w.status === "listed" ? { as: "job", workerId: w.primary ? undefined : w.id } : undefined}
                      sharePath={w.completed && b === "active" && w.status === "listed" ? `/listing/${w.id}` : undefined}
                    />
                  }
                >
                  {w.completed ? <ModerationNotice entity="worker" id={w.id} info={w.moderation} editHref={workerEditHref(w, 3)} /> : null}
                  {w.completed && w.phoneHidden && b === "active" ? <PhoneHiddenNotice text={t("easy.cabinet.phone_hidden")} /> : null}
                  {w.status === "payment_required" && b !== "paused" ? <PayButton compact purpose="worker_listing" targetId={w.id} /> : null}
                  {b === "draft" ? <ContinueLink href={workerEditHref(w)} label={t("easy.cabinet.draft_continue")} /> : null}
                </ListingCard>
              </div>
            );
          })}
        </div>
      ) : null}

      {vacancies.length ? (
        <div className="space-y-2">
          {/* sahifa sarlavhasi allaqachon «E'lonlarim» — vakansiyalar guruhi faqat boshqa guruh bilan birga bo'lsa nomlanadi */}
          {workers.length || masters?.length ? <h2 className={GROUP}>{t("easy.cabinet.group_vacancies")}</h2> : null}
          {vacancies.map((v) => {
            const b = vacancyBucket(v.status);
            const needsPay = paid && (v.status === "draft" || v.status === "expired");
            const waiting = ["moderation_pending", "review", "rejected", "verification_pending"].includes(v.moderation.state);
            const place = v.regionName ? name(v.regionName) : v.isRemote ? t("easy.location.remote") : null;
            return (
              <ListingCard
                key={v.id}
                kind="vacancy"
                title={v.title}
                place={place}
                href={draft ? `/post/vacancy?edit=${v.id}` : `/employer/vacancies/${v.id}`}
                pill={
                  <StatusPill size="sm" tone={waiting ? stateTone(v.moderation.state) : vacancyTone(v.status)}>
                    {v.status === "active" && v.expiresAt
                      ? t("easy.cabinet.status.active_until", { date: formatDate(v.expiresAt, locale) })
                      : waiting || v.moderation.state === "payment_required"
                        ? t(`easy.cabinet.status.${v.moderation.state}`)
                        : t(`easy.cabinet.status.${v.status}`)}
                  </StatusPill>
                }
                stats={b === "draft" ? null : <Stats views={v.views} contacts={v.contacts} />}
                menu={
                  <ListingMenu
                    kind="vacancy"
                    id={v.id}
                    title={v.title}
                    bucket={b}
                    viewHref={`/employer/vacancies/${v.id}`}
                    editHref={v.status !== "hidden" ? `/post/vacancy?edit=${v.id}` : undefined}
                    canPause={v.status === "active"}
                    canResume={v.status === "paused" || b === "finished"}
                    finish={v.status === "active" || v.status === "paused" || v.status === "pending_review" ? { as: "worker" } : undefined}
                    sharePath={v.status === "active" ? `/jobs/${v.slug}` : undefined}
                  />
                }
              >
                <ModerationNotice entity="vacancy" id={v.id} info={v.moderation} editHref={`/post/vacancy?edit=${v.id}`} />
                {v.phoneHidden && v.status !== "hidden" && b !== "finished" ? <PhoneHiddenNotice text={t("easy.cabinet.phone_hidden")} /> : null}
                {v.applications.total || needsPay ? (
                  <div className="flex flex-wrap gap-2">
                    {v.applications.total ? (
                      <Button asChild className={CHIP}>
                        <Link href={`/employer/vacancies/${v.id}/applications`} data-my-listing-apps>
                          <UsersRound className="size-4" aria-hidden /> {t("easy.cabinet.applications", { count: v.applications.total })}
                          {v.applications.fresh ? <span className="rounded-md bg-primary-foreground/15 px-1.5 text-xs font-bold">{t("easy.cabinet.applications_new", { count: v.applications.fresh })}</span> : null}
                        </Link>
                      </Button>
                    ) : null}
                    {needsPay ? <PayButton compact purpose="vacancy_publish" targetId={v.id} /> : null}
                  </div>
                ) : null}
                {b === "draft" && !needsPay ? <ContinueLink href={`/post/vacancy?edit=${v.id}`} label={t("easy.cabinet.draft_continue")} /> : null}
              </ListingCard>
            );
          })}
        </div>
      ) : null}

      {/* Universal ustalar e'lonlari: holati, ko'rishlar va qo'ng'iroqlar, boshqaruv — usta kabinetida tahrirlanadi */}
      {masters?.length ? (
        <div className="space-y-2" data-my-masters>
          <h2 className={GROUP}>{t("easy.cabinet.master_listings")}</h2>
          {masters.map((m) => {
            const b = masterBucket(m.status);
            return (
              <div key={m.id} data-my-master={m.id}>
                <ListingCard
                  kind="master"
                  title={m.title}
                  place={null}
                  href="/ustalar/kabinet"
                  pill={
                    <StatusPill size="sm" tone={m.status === "active" ? "ok" : m.status === "pending_review" || m.status === "rejected" ? "wait" : "off"}>
                      {t(`masters.status.${m.status}`)}
                    </StatusPill>
                  }
                  stats={b === "draft" ? null : <Stats views={m.views_count ?? 0} contacts={m.phone_clicks_count ?? 0} />}
                  menu={
                    <ListingMenu
                      kind="master"
                      id={m.id}
                      title={m.title}
                      bucket={b}
                      viewHref={m.status === "active" ? `/ustalar/${m.slug}` : undefined}
                      editHref="/ustalar/kabinet"
                      canPause={m.status === "active"}
                      canResume={m.status === "hidden"}
                      sharePath={m.status === "active" ? `/ustalar/${m.slug}` : undefined}
                    />
                  }
                >
                  {b === "draft" ? <ContinueLink href="/ustalar/kabinet" label={t("easy.cabinet.draft_continue")} /> : null}
                </ListingCard>
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}

function ContinueLink({ href, label }: { href: string; label: string }) {
  return (
    <Button asChild variant="outline" className={CHIP}>
      <Link href={href} data-listing-continue>
        <Pencil className="size-4" aria-hidden /> {label}
      </Link>
    </Button>
  );
}
