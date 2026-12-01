import { describe, expect, it } from "vitest";
import { BOT_UA, entryPath, hasName, homeEntryStep, nextEntryStep, type EntryState } from "./flow";

const fresh: EntryState = { bot: false, localeChosen: false, introDone: false, mode: null, session: null, inFlow: false };
const worker = { workerOnboarded: true, employerOnboarded: false };
const newcomer = { workerOnboarded: false, employerOnboarded: false };

describe("kirish oqimi: keyingi qadam", () => {
  it("yangi mehmon: bitta xush kelibsiz ekrani (til + rol), keyin — kirish faqat kerak bo'lganda", () => {
    expect(nextEntryStep(fresh)).toBe("welcome");
    expect(nextEntryStep({ ...fresh, localeChosen: true })).toBe("welcome");
    expect(nextEntryStep({ ...fresh, localeChosen: true, introDone: true })).toBe("login");
  });

  it("kirgan yangi foydalanuvchi (ega, 2026-12-01): anketa yo'q — ism va rol ma'lum bo'lsa darhol tayyor, aks holda bitta oyna", () => {
    const s = { ...fresh, localeChosen: true, introDone: true, session: { ...newcomer, named: true } };
    expect(nextEntryStep(s)).toBe("hello");
    expect(nextEntryStep({ ...s, mode: "worker" })).toBe("done");
    expect(nextEntryStep({ ...s, mode: "employer" })).toBe("done");
    expect(nextEntryStep({ ...s, mode: "worker", session: { ...newcomer, named: false } })).toBe("hello");
    // xush kelibsiz ekrani (til) kirgan odamga qayta ko'rsatilmaydi — rol shu bitta oynada
    expect(nextEntryStep({ ...fresh, session: { ...newcomer, named: true } })).toBe("hello");
    expect(nextEntryStep({ ...fresh, session: { ...newcomer, named: true }, mode: "worker" })).toBe("done");
  });

  it("qaytgan foydalanuvchi (birorta roli tayyor) — hech qanday qadam yo'q, til cookie'si bo'lmasa ham", () => {
    expect(nextEntryStep({ ...fresh, session: worker })).toBe("done");
    expect(nextEntryStep({ ...fresh, session: { workerOnboarded: false, employerOnboarded: true }, mode: "worker" })).toBe("done");
  });

  it("qidiruv robotiga hech qachon oqim ko'rsatilmaydi", () => {
    expect(nextEntryStep({ ...fresh, bot: true })).toBe("done");
    for (const ua of ["Mozilla/5.0 (compatible; Googlebot/2.1)", "YandexBot/3.0", "TelegramBot (like TwitterBot)", "facebookexternalhit/1.1", "Chrome-Lighthouse"]) {
      expect(BOT_UA.test(ua)).toBe(true);
    }
    expect(BOT_UA.test("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36")).toBe(false);
  });
});

describe("bosh sahifa: qachon oqimga o'tkaziladi", () => {
  it("birinchi ochilish — darhol chat (2026-11-21: rol so'ralmaydi, AI o'zi aniqlaydi)", () => {
    expect(homeEntryStep(fresh)).toBeNull();
    expect(homeEntryStep({ ...fresh, localeChosen: true })).toBeNull();
  });

  it("xush kelibsiz ekranini o'tgan mehmon kirishga majburlanmaydi (bosh sahifa ochiq)", () => {
    expect(homeEntryStep({ ...fresh, localeChosen: true, introDone: true })).toBeNull();
  });

  it("oqimni boshlab, oynani o'tmagan — o'sha oynaga; ism va rol bor — bosh sahifa (anketaga majburlanmaydi)", () => {
    const s: EntryState = { ...fresh, localeChosen: true, introDone: true, session: { ...newcomer, named: true }, mode: "worker" };
    expect(homeEntryStep({ ...s, inFlow: true })).toBeNull();
    expect(homeEntryStep({ ...s, inFlow: true, mode: null })).toBe("hello");
    expect(homeEntryStep({ ...s, mode: null })).toBeNull();
    expect(homeEntryStep(s)).toBeNull();
  });

  it("qaytgan foydalanuvchi va robot — bosh sahifaning o'zi", () => {
    expect(homeEntryStep({ ...fresh, session: worker, inFlow: true })).toBeNull();
    expect(homeEntryStep({ ...fresh, bot: true })).toBeNull();
  });
});

describe("qadam manzillari", () => {
  it("har qadam o'z sahifasiga; kirishdan keyin oqimga qaytiladi", () => {
    expect(entryPath("welcome", { mode: null })).toBe("/start/til");
    expect(entryPath("login", { mode: null })).toBe("/auth?next=%2Fstart");
    expect(entryPath("hello", { mode: null })).toBe("/start/salom");
  });

  it("bitta oyna (ism + rol) — kelgan manzil bilan; anketa yo'q", () => {
    expect(entryPath("hello", { mode: "worker", next: "/jobs/kassir-123?apply=1" })).toBe(`/start/salom?next=${encodeURIComponent("/jobs/kassir-123?apply=1")}`);
    expect(entryPath("hello", { mode: null, next: "https://evil.example/x" })).toBe("/start/salom");
  });

  it("tugagach: ikkala rol ham asosiy ekranga (chat); kelgan manzil saqlanadi", () => {
    // 2026-11-20: oqim tugagach ikkala rol ham asosiy ekranga — chat
    expect(entryPath("done", { mode: "employer", employerOnboarded: true })).toBe("/chat");
    expect(entryPath("done", { mode: "employer", employerOnboarded: false })).toBe("/chat");
    expect(entryPath("done", { mode: "worker" })).toBe("/chat");
    expect(entryPath("done", { mode: null })).toBe("/chat");
    expect(entryPath("done", { mode: "worker", next: "/jobs/kassir-123?apply=1" })).toBe("/jobs/kassir-123?apply=1");
    expect(entryPath("login", { mode: null, next: "/jobs/kassir-123" })).toBe(`/auth?next=${encodeURIComponent("/start?next=%2Fjobs%2Fkassir-123")}`);
  });

  it("tashqi manzil qabul qilinmaydi", () => {
    expect(entryPath("done", { mode: "worker", next: "https://evil.example/x" })).toBe("/chat");
    expect(entryPath("done", { mode: "worker", next: "//evil.example" })).toBe("/chat");
  });
});

describe("ism bormi", () => {
  it("kamida 2 harf; bo'sh joylar hisobga olinmaydi", () => {
    expect(hasName("Aziz")).toBe(true);
    expect(hasName("  A ")).toBe(false);
    expect(hasName("")).toBe(false);
    expect(hasName(null)).toBe(false);
  });
});
