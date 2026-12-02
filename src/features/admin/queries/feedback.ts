import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database.types";
import { PAGE_SIZE, oneOf, pageRange, parsePage, param, toPaged, type Paged, type SearchParams } from "./shared";

export const FEEDBACK_STATUSES = ["new", "read", "done"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export interface FeedbackFilters {
  status: FeedbackStatus;
  page: number;
}

export type FeedbackRow = Tables<"feedback"> & {
  author: { id: string; first_name: string | null; last_name: string | null } | null;
};

export function parseFeedbackFilters(sp: SearchParams): FeedbackFilters {
  return { status: oneOf(param(sp, "status"), FEEDBACK_STATUSES) ?? "new", page: parsePage(sp) };
}

/** Taklif va shikoyatlar (0099): yangilari eskidan yangiga (navbat), qolganlari — eng yangisi birinchi */
export async function listFeedback(f: FeedbackFilters): Promise<Paged<FeedbackRow> & { error: string | null }> {
  const supabase = await createClient();
  const [from, to] = pageRange(f.page);
  const { data, count, error } = await supabase
    .from("feedback")
    .select("*, author:profiles!feedback_profile_id_fkey(id, first_name, last_name)", { count: "exact" })
    .eq("status", f.status)
    .order("created_at", { ascending: f.status === "new" })
    .range(from, to);
  const rows = (data ?? []).map((r) => ({ ...r, author: Array.isArray(r.author) ? (r.author[0] ?? null) : r.author })) as FeedbackRow[];
  return { ...toPaged(rows, count, f.page, PAGE_SIZE), error: error?.message ?? null };
}

export async function feedbackStatusCounts(): Promise<Record<FeedbackStatus, number>> {
  const supabase = await createClient();
  const res = await Promise.all(FEEDBACK_STATUSES.map((s) => supabase.from("feedback").select("id", { count: "exact", head: true }).eq("status", s)));
  return { new: res[0]?.count ?? 0, read: res[1]?.count ?? 0, done: res[2]?.count ?? 0 };
}
