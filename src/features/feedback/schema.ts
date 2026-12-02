import { z } from "zod";

/** Taklif va shikoyat (0099): har sahifadagi «Fikr» tugmasidan; mehmon ham yuboradi */
export const FEEDBACK_KINDS = ["suggestion", "complaint"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const FEEDBACK_MESSAGE_MIN = 3;
export const FEEDBACK_MESSAGE_MAX = 2000;
export const FEEDBACK_CONTACT_MAX = 100;

export const feedbackSchema = z.object({
  kind: z.enum(FEEDBACK_KINDS),
  message: z.string().trim().min(FEEDBACK_MESSAGE_MIN).max(FEEDBACK_MESSAGE_MAX),
  contact: z
    .string()
    .trim()
    .max(FEEDBACK_CONTACT_MAX)
    .optional()
    .transform((v) => v || null),
  /** qaysi sahifadan (yo'l + so'rov qismi, qisqartiriladi) */
  page: z
    .string()
    .optional()
    .transform((v) => cleanPage(v)),
  /** spam tuzog'i: odam ko'rmaydigan maydon — to'ldirilgan bo'lsa, xabar jim tashlanadi */
  website: z.string().optional(),
});

export type FeedbackInput = z.input<typeof feedbackSchema>;

/** Faqat sayt ichidagi yo'l (boshqa domen yoki protokol — yozilmaydi), 300 belgigacha */
export function cleanPage(v: string | undefined | null): string | null {
  if (!v || !v.startsWith("/") || v.startsWith("//")) return null;
  return v.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 300) || null;
}

/** Admin bildirishnomasi uchun qisqa parcha (bitta qator) */
export function feedbackPreview(message: string, max = 140): string {
  const one = message.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
}
