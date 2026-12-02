import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canOpenFeedback, noteError, openFeedback, recentErrors, registerFeedbackOpener, resetFeedbackBus } from "./feedback-bus";

beforeEach(() => {
  // noteError faqat brauzerda ishlaydi — oddiy window o'rinbosari
  vi.stubGlobal("window", { location: { pathname: "/jobs" } });
});
afterEach(() => {
  resetFeedbackBus();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("«Fikr» ko'prigi", () => {
  it("oxirgi 5 ta xato, takror (3 s ichida) bir marta; eskisi (15 daqiqa) tashlanadi", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-02T10:00:00Z"));
    noteError("toast", "Xato bo'ldi");
    noteError("toast", "Xato bo'ldi");
    expect(recentErrors()).toHaveLength(1);
    for (let i = 0; i < 6; i++) noteError("js", `e${i}`);
    expect(recentErrors().map((e) => e.m)).toEqual(["e1", "e2", "e3", "e4", "e5"]);
    vi.setSystemTime(new Date("2026-12-02T10:20:00Z"));
    expect(recentErrors()).toHaveLength(0);
  });
  it("oyna ochuvchi: ro'yxatdan o'tmagan bo'lsa — tugma chiqmaydi", () => {
    expect(canOpenFeedback()).toBe(false);
    const fn = vi.fn();
    const off = registerFeedbackOpener(fn);
    expect(canOpenFeedback()).toBe(true);
    openFeedback({ error: "Internet yo'q" });
    expect(fn).toHaveBeenCalledWith({ error: "Internet yo'q" });
    off();
    expect(canOpenFeedback()).toBe(false);
  });
});
