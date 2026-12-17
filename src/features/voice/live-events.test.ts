import { describe, expect, it } from "vitest";
import { EMPTY_LIVE, applyLiveEvent, liveDone, liveText } from "./live-events";

/** Jonli tanish (2026-12-16): so'zlar aytilgan zahoti; to'xtatilganda — yakuniy matn delta'lar o'rniga */
const delta = (item_id: string, d: string) => ({ type: "conversation.item.input_audio_transcription.delta", item_id, delta: d });
const done = (item_id: string, transcript: string) => ({ type: "conversation.item.input_audio_transcription.completed", item_id, transcript });

describe("live-events", () => {
  it("delta'lar qo'shilib boradi; yakuniy matn ularning o'rniga", () => {
    let t = EMPTY_LIVE;
    for (const d of ["Toshkent", "dan osh", "paz ishi"]) t = applyLiveEvent(t, delta("a", d));
    expect(liveText(t)).toBe("Toshkentdan oshpaz ishi");
    expect(liveDone(t)).toBe(false);
    t = applyLiveEvent(t, done("a", "Toshkentdan oshpaz ishi kerak."));
    expect(liveText(t)).toBe("Toshkentdan oshpaz ishi kerak.");
    expect(liveDone(t)).toBe(true);
    // kech kelgan delta yakuniy matnni buzmaydi
    expect(liveText(applyLiveEvent(t, delta("a", " xxx")))).toBe("Toshkentdan oshpaz ishi kerak.");
  });

  it("bir nechta bo'lak — kelgan tartibda; noma'lum hodisa — o'zgarishsiz; xato — failed", () => {
    let t = applyLiveEvent(EMPTY_LIVE, delta("a", "Men  oshpazman."));
    t = applyLiveEvent(t, delta("b", "Нужна работа"));
    expect(liveText(t)).toBe("Men oshpazman. Нужна работа");
    expect(applyLiveEvent(t, { type: "session.created" })).toBe(t);
    expect(applyLiveEvent(t, null)).toBe(t);
    expect(applyLiveEvent(t, { type: "error", error: { message: "x" } }).failed).toBe(true);
    expect(liveDone(EMPTY_LIVE)).toBe(false);
  });
});
