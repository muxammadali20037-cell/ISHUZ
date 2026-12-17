/**
 * Jonli tanish (OpenAI Realtime, gpt-live-transcribe) hodisalaridan matn: "delta" — aytilayotgan so'zlar (darhol ko'rinadi),
 * "completed" — shu bo'lakning yakuniy matni (delta'lar o'rniga). Bo'laklar item_id bo'yicha, kelgan tartibda.
 * Sof funksiyalar — brauzersiz unit test.
 */
export interface LiveTranscript {
  order: string[];
  items: Record<string, { text: string; final: boolean }>;
  failed: boolean;
}

export const EMPTY_LIVE: LiveTranscript = { order: [], items: {}, failed: false };

type LiveEvent = { type?: string; item_id?: string; delta?: string; transcript?: string };

export function applyLiveEvent(t: LiveTranscript, raw: unknown): LiveTranscript {
  const ev = (raw && typeof raw === "object" ? raw : {}) as LiveEvent;
  const id = typeof ev.item_id === "string" ? ev.item_id : null;
  switch (ev.type) {
    case "conversation.item.input_audio_transcription.delta": {
      if (!id || typeof ev.delta !== "string") return t;
      const cur = t.items[id];
      if (cur?.final) return t;
      return { ...t, order: cur ? t.order : [...t.order, id], items: { ...t.items, [id]: { text: (cur?.text ?? "") + ev.delta, final: false } } };
    }
    case "conversation.item.input_audio_transcription.completed": {
      if (!id) return t;
      const cur = t.items[id];
      return { ...t, order: cur ? t.order : [...t.order, id], items: { ...t.items, [id]: { text: typeof ev.transcript === "string" ? ev.transcript : (cur?.text ?? ""), final: true } } };
    }
    case "conversation.item.input_audio_transcription.failed":
    case "error":
      return { ...t, failed: true };
    default:
      return t;
  }
}

/** Ko'rsatiladigan matn: bo'laklar tartibda, bitta bo'shliq bilan */
export function liveText(t: LiveTranscript): string {
  return t.order
    .map((id) => t.items[id]?.text.replace(/\s+/g, " ").trim() ?? "")
    .filter(Boolean)
    .join(" ");
}

/** Hamma bo'lak yakunlandimi (to'xtatilgandan keyin "completed" kutiladi) */
export function liveDone(t: LiveTranscript): boolean {
  return t.order.length > 0 && t.order.every((id) => t.items[id]?.final);
}
