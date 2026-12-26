/**
 * Bildirishnoma matnini (sarlavha + tana + ikonka) type + payload dan yasaydi.
 * Sof funksiya: UI (client/server) va Telegram dispatcher ikkalasi ham shu yerdan foydalanadi.
 * Faqat `t` va `locale` ga bog'liq (sana — @/lib/format orqali; testlanadi).
 */
import type { TFunction } from "@/lib/i18n/translate";
import type { Locale } from "@/lib/i18n/config";
import type { Enums, Json } from "@/types/database.types";
import { isoToTashkent } from "@/features/applications/tashkent-time";
import { formatDate } from "@/lib/format/date";
import { matchLevel } from "@/features/matching/level";
import { latinToCyrillic } from "@/lib/i18n/translit";

export type NotificationType = Enums<"notification_type">;

export type NotificationIcon =
  | "application"
  | "status"
  | "offer"
  | "offer_response"
  | "message"
  | "interview"
  | "expiring"
  | "match_vacancy"
  | "match_worker"
  | "verification"
  | "review"
  | "system";

export interface RenderedNotification {
  title: string;
  body: string;
  icon: NotificationIcon;
}

type PayloadRecord = Record<string, unknown>;

function asRecord(payload: Json | PayloadRecord | null | undefined): PayloadRecord {
  return payload && typeof payload === "object" && !Array.isArray(payload) ? (payload as PayloadRecord) : {};
}

function str(p: PayloadRecord, key: string): string {
  const v = p[key];
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return "";
}

function num(p: PayloadRecord, key: string): number | null {
  const v = p[key];
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
}

/** 5000000 → "5 000 000" (kutubxonasiz; Telegram dispatcher uchun ham) */
function groupThousands(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function salaryText(t: TFunction, from: number | null, to: number | null): string {
  const currency = t("notifications.salary.currency");
  if (from && to) {
    if (from === to) return `${groupThousands(from)} ${currency}`;
    return t("notifications.salary.range", { from: groupThousands(from), to: groupThousands(to), currency });
  }
  if (from) return t("notifications.salary.from", { from: groupThousands(from), currency });
  if (to) return t("notifications.salary.to", { to: groupThousands(to), currency });
  return "";
}

/**
 * ISO sana → "3-oktabr" / "3 октября" (Asia/Tashkent). date-fns tillari bilan: brauzerlarda o'zbekcha Intl oy nomlari yo'q
 * (Chrome "M10 3" chiqarardi), shuning uchun Intl ishlatilmaydi.
 */
function dayText(iso: string, locale: Locale): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return formatDate(d, locale, "d MMMM");
}

/** Moslik darajasi matni ("Juda mos"); ilovadagi kabi foiz ko'rsatilmaydi */
function levelText(t: TFunction, score: number | null): string {
  return score === null ? "" : t(`common.labels.match_level.${matchLevel(score)}`);
}

/** "Botir ." (familiyasi bo'sh — eski trigger shunday yozgan) → "Botir"; "Ali V." o'zgarmaydi */
function personName(p: PayloadRecord, key: string): string {
  return str(p, key).replace(/\s+\.$/, "");
}

function tEnum(t: TFunction, group: string, value: string): string {
  if (!value) return "";
  const key = `enums.${group}.${value}`;
  const out = t(key);
  return out === key ? value : out;
}

/** Haftalik raqamlar (adminlarga): har qatorda shu hafta va o'tgan hafta. Faqat sonlar — shaxsiy ma'lumot yo'q */
function weeklyBody(t: TFunction, cur: PayloadRecord, prev: PayloadRecord): string {
  const k = "notifications.weekly";
  const line = (key: string, field: string, suffix = "") => {
    const n = num(cur, field) ?? 0;
    const was = num(prev, field);
    const value = `${groupThousands(n)}${suffix}`;
    // "+" (chegaraga yetgan tashrifchilar) faqat shu haftaga; pul birligi ikkala songa ham
    const unit = suffix === "+" ? "" : suffix;
    return was === null ? `${t(`${k}.${key}`)}: ${value}` : `${t(`${k}.${key}`)}: ${value} (${t(`${k}.prev`, { n: `${groupThousands(was)}${unit}` })})`;
  };
  const apps = num(cur, "applications") ?? 0;
  const active = num(cur, "activeVacancies") ?? 0;
  const perVacancy = active > 0 ? String(Math.round((apps / active) * 10) / 10) : "0";
  return [
    line("employers", "employers"),
    line("vacancies", "vacancies"),
    line("applications", "applications"),
    `${t(`${k}.per_vacancy`)}: ${perVacancy}`,
    line("visitors", "visitors", cur.visitorsCapped === true ? "+" : ""),
    line("top_buyers", "topBuyers"),
    line("repeat_buyers", "repeatBuyers"),
    line("revenue", "revenue", ` ${t("notifications.salary.currency")}`),
  ].join("\n");
}

/**
 * renderNotification('application_received', {vacancy_title, worker_name, match_score}, t, 'uz')
 *   → { title: "Yangi ariza: Kassir", body: "Ali V. ariza yubordi · Juda mos", icon: "application" }
 */
export function renderNotification(type: NotificationType, payload: Json | PayloadRecord | null | undefined, t: TFunction, locale: Locale = "uz"): RenderedNotification {
  const p = asRecord(payload);
  const k = `notifications.types.${type}`;

  switch (type) {
    case "application_received": {
      // moslik darajasi ("Juda mos") ko'rsatilmaydi (ega, 2026-11-22: "moslik umuman kerak emas")
      const params = { vacancy_title: str(p, "vacancy_title"), worker_name: personName(p, "worker_name") };
      return { title: t(`${k}.title`, params), body: t(`${k}.body`, params), icon: "application" };
    }
    case "application_status": {
      const status = str(p, "status");
      const params = { vacancy_title: str(p, "vacancy_title"), company_name: str(p, "company_name"), status: tEnum(t, "application_status", status) };
      if (status === "withdrawn") return { title: t(`${k}.title_withdrawn`, params), body: t(`${k}.body_withdrawn`, params), icon: "status" };
      return { title: t(`${k}.title`, params), body: params.company_name ? t(`${k}.body_company`, params) : t(`${k}.body`, params), icon: "status" };
    }
    case "interview_invite": {
      const params = { vacancy_title: str(p, "vacancy_title"), company_name: str(p, "company_name") };
      const lines = [params.company_name ? t(`${k}.body_company`, params) : t(`${k}.body`, params)];
      // Suhbat vaqti va joyi (Toshkent vaqti) — bo'lsa qo'shiladi
      const at = str(p, "interview_at");
      if (at && !Number.isNaN(Date.parse(at))) {
        const { date, time } = isoToTashkent(at);
        lines.push(t(`${k}.when`, { when: `${date.split("-").reverse().join(".")} ${time}` }));
      }
      const place = str(p, "interview_place");
      if (place) lines.push(t(`${k}.where`, { place }));
      const rescheduled = p.rescheduled === true;
      return { title: t(rescheduled ? `${k}.title_rescheduled` : `${k}.title`, params), body: lines.join("\n"), icon: "interview" };
    }
    case "offer_received": {
      const salary = salaryText(t, num(p, "salary_from"), num(p, "salary_to"));
      const params = { title: str(p, "title"), company_name: str(p, "company_name"), salary };
      return { title: t(`${k}.title`, params), body: salary ? t(`${k}.body_salary`, params) : t(`${k}.body`, params), icon: "offer" };
    }
    case "offer_response": {
      const status = str(p, "status");
      const params = { title: str(p, "title"), worker_name: personName(p, "worker_name"), status: tEnum(t, "offer_status", status) };
      const title = status === "accepted" ? t(`${k}.title_accepted`, params) : status === "declined" ? t(`${k}.title_declined`, params) : t(`${k}.title`, params);
      return { title, body: t(`${k}.body`, params), icon: "offer_response" };
    }
    case "new_message": {
      const preview = str(p, "preview");
      const params = { sender_name: str(p, "sender_name"), preview };
      return { title: t(`${k}.title`, params), body: preview ? t(`${k}.body`, params) : t(`${k}.body_attachment`, params), icon: "message" };
    }
    case "vacancy_expiring": {
      const params = { vacancy_title: str(p, "vacancy_title"), expires_at: dayText(str(p, "expires_at"), locale) };
      return { title: t(`${k}.title`, params), body: t(`${k}.body`, params), icon: "expiring" };
    }
    case "new_matching_vacancy": {
      const score = num(p, "score");
      const count = num(p, "count") ?? 1;
      const params = { vacancy_title: str(p, "vacancy_title"), level: levelText(t, score), count };
      if (count > 1) return { title: t(`${k}.title_many`, params), body: t(`${k}.body_many`, params), icon: "match_vacancy" };
      return { title: t(`${k}.title`, params), body: score !== null ? t(`${k}.body`, params) : t(`${k}.body_noscore`, params), icon: "match_vacancy" };
    }
    case "new_matching_worker": {
      // 0051+: { vacancy_title, count, workers: [{ name, score }] }; eski: { worker_name, score }
      const first = Array.isArray(p.workers) ? asRecord(p.workers[0] as Json) : {};
      const score = num(p, "score") ?? num(first, "score");
      const count = num(p, "count") ?? 1;
      const params = { vacancy_title: str(p, "vacancy_title"), worker_name: personName(p, "worker_name") || personName(first, "name"), level: levelText(t, score), count };
      if (count > 1) return { title: t(`${k}.title_many`, params), body: t(`${k}.body_many`, params), icon: "match_worker" };
      return { title: t(`${k}.title`, params), body: score !== null ? t(`${k}.body`, params) : t(`${k}.body_noscore`, params), icon: "match_worker" };
    }
    case "verification_result": {
      const status = str(p, "status");
      const note = str(p, "note");
      const params = { type: tEnum(t, "verification_type", str(p, "type")), note, status: tEnum(t, "verification_status", status) };
      const title = status === "verified" ? t(`${k}.title_verified`, params) : status === "rejected" ? t(`${k}.title_rejected`, params) : t(`${k}.title`, params);
      return { title, body: note ? t(`${k}.body_note`, params) : t(`${k}.body`, params), icon: "verification" };
    }
    case "review_received": {
      const params = { rating: num(p, "rating") ?? "" };
      return { title: t(`${k}.title`, params), body: t(`${k}.body`, params), icon: "review" };
    }
    case "system":
      if (str(p, "kind") === "contact_request") {
        return { title: t("contacts.notify.request_title"), body: t("contacts.notify.request_body", { name: str(p, "name") || "—" }), icon: "system" };
      }
      if (str(p, "kind") === "contact_approved") {
        return { title: t("contacts.notify.approved_title"), body: t("contacts.notify.approved_body", { name: str(p, "name") || "—" }), icon: "system" };
      }
      if (str(p, "kind") === "saved_search") {
        return { title: t("saved.searches.notification_title"), body: t("saved.searches.notification_body", { label: str(p, "label"), count: num(p, "count") ?? 0 }), icon: "match_vacancy" };
      }
      if (str(p, "kind") === "job_digest") {
        // 0119: ishchi e'loni egasiga kuniga bitta xabar — kasbi va viloyati bo'yicha yangi vakansiyalar (sayt + davlat bazasi)
        const byLocale = (key: string) =>
          (locale === "ru" ? str(p, `${key}_ru`) : locale === "en" ? str(p, `${key}_en`) : locale === "oz" ? str(p, `${key}_oz`) || latinToCyrillic(str(p, key)) : "") || str(p, key);
        const count = num(p, "count") ?? 0;
        const gov = num(p, "gov") ?? 0;
        const region = byLocale("region");
        const body = [
          region ? t("notifications.job_digest.body", { region, count }) : t("notifications.job_digest.body_noregion", { count }),
          gov > 0 ? (gov === count ? t("notifications.job_digest.gov_all") : t("notifications.job_digest.gov", { gov })) : "",
          t("notifications.job_digest.stop"),
        ].filter(Boolean);
        return { title: t("notifications.job_digest.title", { label: byLocale("label") || "—" }), body: body.join(" "), icon: "match_vacancy" };
      }
      if (str(p, "kind") === "still_looking") {
        // 0104: ishchi e'loni 14 kundan beri ochiq — "Hali ish qidiryapsizmi?" (Telegram'da javob tugmalari bilan)
        const count = num(p, "count") ?? 1;
        return { title: t("notifications.still_looking.title"), body: count > 1 ? t("notifications.still_looking.body_many", { count }) : t("notifications.still_looking.body"), icon: "system" };
      }
      if (str(p, "kind") === "listing_expiring" || str(p, "kind") === "listing_expired") {
        const key = str(p, "kind") === "listing_expiring" ? "listing_expiring" : "listing_expired";
        return { title: t(`notifications.listing.${key}_title`), body: t(`notifications.listing.${key}_body`), icon: "system" };
      }
      if (str(p, "kind") === "ai_alert") {
        const from = num(p, "salary_from");
        const to = num(p, "salary_to");
        // davr: yangi yozuvlarda payload'da, eskilarida Telegram yuboruvchi e'londan qo'shadi ("/oy", "/kun")
        const type = str(p, "salary_type");
        const period = type && type !== "negotiable" ? tEnum(t, "salary_type_suffix", type) : "";
        const salary = p.negotiable === true || (!from && !to) ? t("saved.ai_alerts.negotiable") : `${salaryText(t, from, to)}${period === type ? "" : period}`;
        const who = str(p, "who") + (p.verified === true ? " ✅" : "");
        return {
          title: t("saved.ai_alerts.notify_title", { title: str(p, "title") }),
          body: t("saved.ai_alerts.notify_body", { who: who || "—", region: str(p, "region") || "—", salary }),
          icon: "match_vacancy",
        };
      }
      if (str(p, "kind") === "ai_worker_alert") {
        // ish beruvchiga: mos nomzod (telefonsiz) — ism, hudud, tajriba, kutgan maoshi
        const pick = (key: string) => (locale === "ru" ? str(p, `${key}_ru`) : "") || str(p, key);
        const salary = num(p, "salary");
        const body = [
          str(p, "name"),
          pick("region"),
          tEnum(t, "experience_level", str(p, "experience")),
          salary ? t("saved.ai_alerts.employer.notify_salary", { amount: groupThousands(salary) }) : "",
        ].filter(Boolean);
        return { title: t("saved.ai_alerts.employer.notify_title", { profession: pick("profession") || "—" }), body: body.join(" · "), icon: "match_worker" };
      }
      if (str(p, "kind") === "moderation_result") {
        const state = str(p, "state");
        const key = state === "active" || state === "listed" ? "active" : state === "rejected" ? "rejected" : state === "verification_pending" ? "verification" : state === "payment_required" ? "payment" : "review";
        const message = str(p, "message");
        return { title: t(`notifications.moderation.${key}_title`), body: key === "rejected" && message ? message : t(`notifications.moderation.${key}_body`, { title: str(p, "title") || "—" }), icon: "verification" };
      }
      if (str(p, "kind") === "security_alert") {
        return {
          title: t("notifications.security.alert_title"),
          body: t("notifications.security.alert_body", { event: str(p, "event_type") || "—", severity: str(p, "severity") || "—", action: str(p, "action") || "—" }),
          icon: "system",
        };
      }
      if (str(p, "kind") === "weekly_report") {
        return { title: t("notifications.weekly.title", { from: dayText(str(p, "from"), locale), to: dayText(str(p, "to"), locale) }), body: weeklyBody(t, asRecord(p.cur as Json), asRecord(p.prev as Json)), icon: "system" };
      }
      if (str(p, "kind") === "daily_changes") {
        // adminga har kuni 21:00: docs/CHANGELOG.md dagi bugungi o'zgarishlar sarlavhalari (features/admin/daily-changes)
        const items = Array.isArray(p.items) ? p.items.filter((x): x is string => typeof x === "string" && x.trim() !== "") : [];
        const more = num(p, "more") ?? 0;
        const lines = items.map((x) => `• ${x}`);
        if (more > 0) lines.push(t("notifications.daily.more", { n: more }));
        return { title: t("notifications.daily.title", { date: dayText(str(p, "day"), locale) }), body: lines.length ? lines.join("\n") : t("notifications.daily.none"), icon: "system" };
      }
      if (str(p, "kind") === "feedback") {
        // adminga: saytdagi «Fikr» tugmasidan yangi taklif yoki shikoyat (0099)
        // 0100: matn bo'lmasa — qaysi xato yoki qaysi joy; rasm bo'lsa — "rasm bilan"
        const error = str(p, "error"), target = str(p, "target");
        const lead = str(p, "preview") || (error ? t("notifications.feedback.error", { text: error }) : target ? t("notifications.feedback.target", { label: target }) : "");
        const body = [lead, p.shot === true ? t("notifications.feedback.with_shot") : ""].filter(Boolean).join(" · ");
        return { title: t(str(p, "feedback_kind") === "complaint" ? "notifications.feedback.title_complaint" : "notifications.feedback.title_suggestion"), body, icon: "system" };
      }
      if (str(p, "kind") === "telegram_relinked") {
        return { title: t("notifications.security.relinked_title"), body: t("notifications.security.relinked_body"), icon: "system" };
      }
      if (str(p, "kind") === "employer_status") {
        const status = str(p, "status");
        const key = status === "verified" ? "employer_verified" : status === "rejected" ? "employer_rejected" : status === "suspended" ? "employer_suspended" : "employer_other";
        return { title: t(`notifications.moderation.${key}_title`), body: status === "verified" ? t("notifications.moderation.employer_verified_body") : str(p, "note"), icon: "verification" };
      }
      if (str(p, "kind") === "payment_success") {
        if (str(p, "purpose") === "wallet_topup") return { title: t("billing.return.paid_topup"), body: t("billing.wallet.purposes.wallet_topup"), icon: "system" };
        return { title: t("billing.return.paid"), body: t(str(p, "purpose") === "vacancy_publish" ? "billing.return.paid_vacancy" : str(p, "purpose") === "ai_alerts" ? "billing.return.paid_ai_alerts" : str(p, "purpose") === "worker_listing" ? "billing.return.paid_listing" : str(p, "purpose") === "contact_unlock" ? "billing.return.paid_contact" : "billing.return.paid_promotion"), icon: "system" };
      }
    // falls through
    default: {
      const title = str(p, "title") || t("notifications.types.system.title");
      return { title, body: str(p, "body"), icon: "system" };
    }
  }
}
