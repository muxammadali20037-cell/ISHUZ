import { FEEDBACK_SHOT_MAX_BYTES } from "./schema";

/** JPEG rasmni tekshiradi (base64 → bayt): faqat haqiqiy JPEG, chegaradan katta emas */
export function decodeShot(dataUrl: string): Buffer | null {
  const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const buf = Buffer.from(b64, "base64");
  if (buf.length < 100 || buf.length > FEEDBACK_SHOT_MAX_BYTES + 1024) return null;
  if (buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return null;
  return buf;
}
