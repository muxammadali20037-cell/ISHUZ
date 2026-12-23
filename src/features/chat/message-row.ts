import type { Json } from "@/types/database.types";
import { attachmentMetaSchema } from "./schema";
import type { AttachmentMeta, ChatMessage, MessageRow } from "./types";

// ./utils.ts dan ajratildi: zod faqat shu yerda kerak, ro'yxat sahifalari (bildirishnomalar, xabarlar) uni yuklamasin

export function parseAttachmentMeta(json: Json | null | undefined): AttachmentMeta | null {
  if (!json || typeof json !== "object" || Array.isArray(json)) return null;
  const parsed = attachmentMetaSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

export function rowToMessage(row: MessageRow, signedUrl: string | null = null): ChatMessage {
  return {
    id: row.id,
    conversation_id: row.conversation_id,
    sender_id: row.sender_id,
    type: row.type,
    body: row.body,
    attachment_path: row.attachment_path,
    attachment_meta: parseAttachmentMeta(row.attachment_meta),
    lat: row.lat,
    lng: row.lng,
    created_at: row.created_at,
    deleted_at: row.deleted_at,
    signed_url: signedUrl,
  };
}
