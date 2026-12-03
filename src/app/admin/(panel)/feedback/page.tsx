import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, Crosshair, ImageIcon, Lightbulb, MessageSquareWarning, Monitor, Smartphone, Tablet } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { fullName } from "@/lib/format/core";
import { formatDateTime, formatRelative } from "@/lib/format/date";
import { getAdminContext } from "@/features/admin/context";
import { FEEDBACK_STATUSES, feedbackStatusCounts, listFeedback, parseFeedbackFilters } from "@/features/admin/queries/feedback";
import type { SearchParams } from "@/features/admin/queries/shared";
import { withParam } from "@/features/admin/url";
import { DataTable } from "@/features/admin/components/data-table";
import { LinkTabs } from "@/features/admin/components/link-tabs";
import { Pagination } from "@/features/admin/components/pagination";
import { AdminPageHeader, Forbidden, QueryError } from "@/features/admin/components/notes";
import { FeedbackActions } from "@/features/admin/components/feedback-actions";
import type { FeedbackRow } from "@/features/admin/queries/feedback";
import type { FeedbackContext } from "@/features/feedback/schema";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t("admin.nav.feedback")} · ${t("admin.shell.title")}` };
}

const BASE = "/admin/feedback";

type T = Awaited<ReturnType<typeof getT>>["t"];
type Ctx = FeedbackContext & { ua?: string; shot_failed?: boolean };

/** 0100: odam yozmasa ham nima bo'lgani — ko'rgan xatosi, bosgan joyi (rasm bilan), qurilmasi, oxirgi xatolar */
function FeedbackExtras({ row, t }: { row: FeedbackRow; t: T }) {
  const c = (row.context ?? {}) as Ctx;
  const DeviceIcon = c.device === "desktop" ? Monitor : c.device === "tablet" ? Tablet : Smartphone;
  const device = [c.device ? t(`admin.feedback.device_${c.device}`) : null, c.app ? t(`admin.feedback.app_${c.app}`) : null, c.vp ? c.vp.replace("x", "×") : null, c.online === false ? t("admin.feedback.offline") : null].filter(Boolean);
  return (
    <div className="mt-1.5 space-y-1.5 text-xs">
      {c.error ? (
        <p className="flex items-start gap-1.5 text-destructive">
          <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
          <span className="break-words">
            <span className="font-semibold">{t("admin.feedback.error")}:</span> {c.error}
          </span>
        </p>
      ) : null}
      {c.target ? (
        <p className="flex items-start gap-1.5">
          <Crosshair className="mt-px size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="break-words">
            <span className="font-semibold">{t("admin.feedback.target")}:</span> {c.target.label ? `«${c.target.label}»` : `<${c.target.tag}>`}
          </span>
        </p>
      ) : null}
      {row.shot_path ? (
        <a href={`/admin/feedback/shot/${row.id}`} target="_blank" rel="noopener" className="block w-fit" data-admin-feedback-shot>
          {/* eslint-disable-next-line @next/next/no-img-element -- yopiq rasm, server orqali (keshlanmaydi) */}
          <img src={`/admin/feedback/shot/${row.id}`} alt={t("admin.feedback.shot")} loading="lazy" className="max-h-56 w-auto rounded-lg border border-border" />
        </a>
      ) : c.shot_failed ? (
        <p className="flex items-center gap-1.5 text-muted-foreground">
          <ImageIcon className="size-3.5" aria-hidden />
          {t("admin.feedback.shot_failed")}
        </p>
      ) : null}
      {device.length ? (
        <p className="flex items-center gap-1.5 text-muted-foreground" title={c.ua}>
          <DeviceIcon className="size-3.5 shrink-0" aria-hidden />
          {device.join(" · ")}
        </p>
      ) : null}
      {c.errors?.length ? (
        <details className="text-muted-foreground">
          <summary className="cursor-pointer select-none">{t("admin.feedback.recent_errors", { count: c.errors.length })}</summary>
          <ul className="mt-1 space-y-0.5 pl-4">
            {c.errors.map((e, i) => (
              <li key={i} className="break-words">
                <span className="font-medium">{t(`admin.feedback.err_${e.k}`)}</span> · {e.m} <span className="opacity-70">({e.p}, {t("admin.feedback.ago_s", { n: e.s })})</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

/** Taklif va shikoyatlar (0099): har sahifadagi «Fikr» tugmasidan kelgan xabarlar */
export default async function AdminFeedbackPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const ctx = await getAdminContext();
  const { t, locale } = await getT();
  if (!ctx.can("reports.view")) return <Forbidden perm="reports.view" />;
  const sp = await searchParams;
  const f = parseFeedbackFilters(sp);
  const [paged, counts] = await Promise.all([listFeedback(f), feedbackStatusCounts()]);
  const canResolve = ctx.can("reports.resolve");

  return (
    <div>
      <AdminPageHeader title={t("admin.feedback.title")} subtitle={t("admin.feedback.subtitle")} />
      <LinkTabs tabs={FEEDBACK_STATUSES.map((s) => ({ href: withParam(BASE, {}, "status", s), label: t(`admin.feedback.status_${s}`), count: counts[s], active: f.status === s }))} />
      <QueryError message={paged.error} />
      <DataTable
        rows={paged.rows}
        rowKey={(r) => r.id}
        empty={<EmptyState title={t("admin.feedback.empty")} />}
        columns={[
          {
            key: "message",
            header: t("admin.feedback.col_message"),
            render: (r) => (
              <div className="max-w-[420px]">
                <Badge variant={r.kind === "complaint" ? "warning" : "primary"} size="sm" className="gap-1">
                  {r.kind === "complaint" ? <MessageSquareWarning className="size-3.5" /> : <Lightbulb className="size-3.5" />}
                  {t(`common.feedback.kind_${r.kind === "complaint" ? "complaint" : "suggestion"}`)}
                </Badge>
                {r.message ? <p className="mt-1 whitespace-pre-line break-words text-sm">{r.message}</p> : null}
                <FeedbackExtras row={r} t={t} />
                {r.page ? (
                  <Link href={r.page} target="_blank" className="mt-1 inline-block max-w-full truncate text-xs text-primary-ink hover:underline">
                    {r.page}
                  </Link>
                ) : null}
              </div>
            ),
          },
          {
            key: "from",
            header: t("admin.feedback.col_from"),
            render: (r) => (
              <div className="text-sm">
                {r.author ? (
                  <Link href={`/admin/users?q=${r.author.id}`} className="hover:underline">
                    {fullName(r.author.first_name, r.author.last_name) || r.author.id.slice(0, 8)}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">{t("admin.feedback.guest")}</span>
                )}
                {r.contact ? <p className="mt-0.5 break-all text-xs">{t("admin.feedback.contact")}: {r.contact}</p> : null}
                {r.locale ? <p className="text-2xs uppercase text-muted-foreground">{r.locale}</p> : null}
              </div>
            ),
          },
          {
            key: "created",
            header: t("admin.feedback.col_time"),
            render: (r) => (
              <p className="text-xs" title={formatDateTime(r.created_at, locale)}>
                {formatRelative(r.created_at, locale)}
              </p>
            ),
          },
          {
            key: "actions",
            header: "",
            align: "right",
            className: "min-w-[220px]",
            render: (r) => (canResolve ? <FeedbackActions id={r.id} status={r.status as "new" | "read" | "done"} /> : null),
          },
        ]}
      />
      <Pagination paged={paged} base={BASE} searchParams={sp} />
    </div>
  );
}
