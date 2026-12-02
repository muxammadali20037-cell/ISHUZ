import { z } from "zod";
import { maskPhones } from "./mask";

/** Taklif va shikoyat (0099): har sahifadagi «Fikr» tugmasidan; mehmon ham yuboradi */
export const FEEDBACK_KINDS = ["suggestion", "complaint"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const FEEDBACK_MESSAGE_MIN = 3;
export const FEEDBACK_MESSAGE_MAX = 2000;
export const FEEDBACK_CONTACT_MAX = 100;
/** «Joyini ko'rsatish» rasmi (JPEG) — bayt; brauzer undan oshirmaydi (sifatni pasaytiradi) */
export const FEEDBACK_SHOT_MAX_BYTES = 450_000;
const SHOT_MAX_CHARS = Math.ceil((FEEDBACK_SHOT_MAX_BYTES * 4) / 3) + 32;


const text = (max: number) => z.string().transform((v) => maskPhones(v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim()).slice(0, max));
const int = (max: number) => z.number().int().min(0).max(max);

/**
 * 0100 · xabar bilan o'zi qo'shiladigan ma'lumot (odam yozmaydi): qurilma, ilova yoki sayt, ekran, oxirgi xatolar,
 * «Joyini ko'rsatish»da bosilgan joy, «Xabar berish»da — qaysi xato. Noma'lum maydonlar tashlanadi, matnlar qisqartiriladi.
 */
export const feedbackContextSchema = z
  .object({
    device: z.enum(["phone", "tablet", "desktop"]).optional(),
    app: z.enum(["android", "telegram", "pwa", "site"]).optional(),
    vp: z.string().regex(/^\d{2,5}x\d{2,5}$/).optional(),
    dpr: z.number().min(0.5).max(5).optional(),
    online: z.boolean().optional(),
    errors: z
      .array(z.object({ k: z.enum(["toast", "action", "js"]), m: text(160), p: text(120), s: int(86_400) }))
      .max(5)
      .optional(),
    target: z.object({ label: text(80), tag: text(20), x: int(10_000), y: int(10_000) }).optional(),
    error: text(160).optional(),
  })
  .strip();
export type FeedbackContext = z.output<typeof feedbackContextSchema>;

export const feedbackSchema = z
  .object({
    kind: z.enum(FEEDBACK_KINDS),
    message: z.string().trim().max(FEEDBACK_MESSAGE_MAX).optional().default(""),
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
    context: feedbackContextSchema.optional(),
    /** «Joyini ko'rsatish» rasmi: data:image/jpeg;base64,… */
    shot: z
      .string()
      .max(SHOT_MAX_CHARS)
      .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/)
      .optional(),
    /** spam tuzog'i: odam ko'rmaydigan maydon — to'ldirilgan bo'lsa, xabar jim tashlanadi */
    website: z.string().optional(),
  })
  // matn: kamida 3 belgi — yoki rasm / bosilgan joy / xato bilan (unda ixtiyoriy)
  .refine((v) => v.message.length >= FEEDBACK_MESSAGE_MIN || !!v.shot || !!v.context?.target || !!v.context?.error, { path: ["message"] });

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
