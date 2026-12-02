"use client";

import { Check, Eye, RotateCcw } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { setFeedbackStatus } from "../actions/feedback";
import { useAdminAction } from "./use-admin-action";

/** Taklif / shikoyat: ko'rildi · hal qilindi · qayta ochish (reports.resolve) */
export function FeedbackActions({ id, status }: { id: string; status: "new" | "read" | "done" }) {
  const { t } = useT();
  const { pending, run } = useAdminAction();
  const set = (next: "new" | "read" | "done") => run(() => setFeedbackStatus({ id, status: next }));
  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {status === "new" ? (
        <Button type="button" size="sm" variant="outline" loading={pending} onClick={() => set("read")}>
          <Eye className="size-4" /> {t("admin.feedback.mark_read")}
        </Button>
      ) : null}
      {status !== "done" ? (
        <Button type="button" size="sm" variant="success" loading={pending} onClick={() => set("done")}>
          <Check className="size-4" /> {t("admin.feedback.mark_done")}
        </Button>
      ) : (
        <Button type="button" size="sm" variant="ghost" loading={pending} onClick={() => set("new")}>
          <RotateCcw className="size-4" /> {t("admin.feedback.reopen")}
        </Button>
      )}
    </div>
  );
}
