import { describe, expect, it } from "vitest";
import { NO_FILTERS, type QuickForm } from "@/features/find/quick-types";
import { alertLoginHref, answerPlace, draftFromForm, isAnyProfession, nextAsk, placeChoices, postBackFor, postBackTarget, readyStep, regionSlugOf, roleOfMode, shownWord, unknownWord, withPlace, type AiPart } from "./guided-logic";
import type { PostAsk, PostDraft } from "./post-logic";

const base = { nodeId: "n1", profession: "Haydovchi", placeKnown: true, askedProfession: false };

describe("chat: keyingi savol (bittadan, bir marta aytilgani qayta so'ralmaydi)", () => {
  it("rol noma'lum — avval rol", () => {
    expect(nextAsk(base, null)).toBe("role");
  });
  it("kasb yo'q — kasb so'raladi", () => {
    expect(nextAsk({ ...base, nodeId: null, profession: "" }, "workers")).toBe("profession");
  });
  it("kasb tushunilmadi — bir marta aniqlashtiriladi, keyin yozilgan so'z bilan qidiriladi", () => {
    expect(nextAsk({ ...base, nodeId: null, profession: "asdkjhqwe" }, "jobs")).toBe("profession");
    expect(nextAsk({ ...base, nodeId: null, profession: "korzinka", askedProfession: true }, "jobs")).toBeNull();
  });
  it("hudud aytilmagan va eslab qolinmagan — hudud", () => {
    expect(nextAsk({ ...base, placeKnown: false }, "jobs")).toBe("place");
  });
  it("hammasi bor — qidiriladi (savolsiz)", () => {
    expect(nextAsk(base, "workers")).toBeNull();
  });
  it("kasb aytilmagan, lekin turi aytilgan («kunlik ish», «masofaviy ish») — kasb so'ralmaydi, faqat hudud", () => {
    const none = { ...base, nodeId: null, profession: "", placeKnown: false };
    expect(nextAsk({ ...none, filters: { ...NO_FILTERS, pay: "daily" } }, "jobs")).toBe("place");
    expect(nextAsk({ ...none, filters: { ...NO_FILTERS, noexp: true } }, "jobs")).toBe("place");
    expect(nextAsk({ ...none, placeKnown: true, place: "remote", filters: NO_FILTERS }, "jobs")).toBeNull();
    // tushunilmagan so'z bilan — baribir bir marta so'raladi
    expect(nextAsk({ ...none, profession: "qwerty", filters: { ...NO_FILTERS, pay: "daily" } }, "jobs")).toBe("profession");
    // filtr ham yo'q — kasb so'raladi
    expect(nextAsk({ ...none, filters: NO_FILTERS }, "jobs")).toBe("profession");
  });
});

describe("hudud tugmalari", () => {
  const places = [
    { value: "all", label: "Butun O'zbekiston" },
    { value: "tashkent_city~d1", label: "Toshkent shahri, Chilonzor" },
    { value: "remote", label: "Masofaviy" },
    { value: "tashkent_city", label: "Toshkent shahri" },
    { value: "samarkand", label: "Samarqand" },
  ];
  it("avval butun O'zbekiston, keyin viloyatlar (tuman emas); masofaviy — faqat ish qidirishda, oxirida", () => {
    expect(placeChoices(places, "jobs").map((p) => p.value)).toEqual(["all", "tashkent_city", "samarkand", "remote"]);
    expect(placeChoices(places, "workers").map((p) => p.value)).toEqual(["all", "tashkent_city", "samarkand"]);
  });
});

describe("rol va oyna javobi", () => {
  it("rejim → qidiruv yo'nalishi", () => {
    expect(roleOfMode("worker")).toBe("jobs");
    expect(roleOfMode("employer")).toBe("workers");
    expect(roleOfMode(null)).toBeNull();
  });
  it("tushunilgan javoblar chat qoralamasiga", () => {
    const form: QuickForm = { mode: "jobs", text: "toshkentda haydovchi", profession: "Haydovchi", nodeId: "n1", place: "tashkent_city", salary: null, filters: NO_FILTERS, places: [], placeKnown: true, intent: "jobs" };
    expect(draftFromForm(form)).toMatchObject({ profession: "Haydovchi", nodeId: "n1", place: "tashkent_city", placeKnown: true, formMode: "jobs", askedProfession: false });
    expect(draftFromForm({ ...form, placeKnown: undefined }).placeKnown).toBe(false);
  });
});

describe("tushunilmagan so'z — odam yozganidek", () => {
  it("katta harf saqlanadi; topilmasa — tushunilgan shakli", () => {
    expect(shownWord("kosmonavt", "Kosmonavt")).toBe("Kosmonavt");
    expect(shownWord("asdkjhqwe", "Menga ASDKJHQWE kerak")).toBe("ASDKJHQWE");
    expect(shownWord("oshpaz", "boshqa matn")).toBe("oshpaz");
  });
});

describe("tayyor bo'lganda: tanlov yoki darhol qidiruv (ega, 2026-11-22)", () => {
  it("savol-javob bilan kelindi — oraliq savolsiz darhol qidiruv (ega, 2026-12-12: e'lonlar, ostida «Barchasini ko'rish» va «E'lon berish»)", () => {
    expect(readyStep({ guided: true })).toBe("search");
    expect(readyStep({ guided: true, see: true })).toBe("search");
  });
  it("bitta to'liq gap («Toshkentda haydovchi ishi») — darhol qidiruv", () => {
    expect(readyStep({})).toBe("search");
  });
  it("e'lon uchun viloyat: viloyat yoki tuman — viloyat; butun O'zbekiston/masofaviy — yo'q", () => {
    expect(regionSlugOf("samarkand")).toBe("samarkand");
    expect(regionSlugOf("tashkent_city~d1")).toBe("tashkent_city");
    expect(regionSlugOf("all")).toBeNull();
    expect(regionSlugOf("remote")).toBeNull();
  });
});

describe("\"ish kerak\" / \"работа\": kasbsiz qidiruv ham bor (ega, 2026-11-22)", () => {
  const base = { nodeId: null, profession: "", placeKnown: false, askedProfession: false };
  it("\"Hamma ishlar\" tanlansa yoki soha aytilgan bo'lsa — kasb qayta so'ralmaydi, keyingisi hudud", () => {
    expect(nextAsk(base, "jobs")).toBe("profession");
    expect(nextAsk({ ...base, anyProfession: true, askedProfession: true }, "jobs")).toBe("place");
    expect(nextAsk({ ...base, anyProfession: true, askedProfession: true }, "workers")).toBe("place");
    expect(nextAsk({ ...base, category: "courier", profession: "Kuryer va yetkazib berish" }, "jobs")).toBe("place");
    // soha bo'yicha ishchi qidiruvi yo'q — ish beruvchidan kasb so'raladi
    expect(nextAsk({ ...base, category: "courier" }, "workers")).toBe("profession");
  });
  it("\"farqi yo'q\", \"hammasi\", \"любая\" — har qanday kasb", () => {
    for (const q of ["hammasi", "Farqi yo'q", "farqi yoq", "istalgan", "Har qanday", "любая", "Все", "без разницы", "ҳаммаси", "Hamma ishlar."]) expect(isAnyProfession(q), q).toBe(true);
    for (const q of ["oshpaz", "hamshira", "har qanday oshpaz", "kerak"]) expect(isAnyProfession(q), q).toBe(false);
  });
});

describe("bosh sahifadagi qidiruv qatori: tanlangan hudud (ega, 2026-11-23 — C varianti)", () => {
  const form: QuickForm = { mode: "jobs", text: "oshpaz", profession: "Oshpaz", nodeId: "n1", place: "all", salary: null, filters: NO_FILTERS, places: [] };
  const tashkent = { value: "tashkent-city", label: "Toshkent shahri" };
  it("matnda hudud yo'q — tanlangan hudud olinadi, hudud qayta so'ralmaydi", () => {
    const d = withPlace(draftFromForm(form), "jobs", tashkent);
    expect(d).toMatchObject({ place: "tashkent-city", placeKnown: true });
    expect(nextAsk(d, "jobs")).toBeNull();
    // "Butun O'zbekiston" ham aniq tanlov — so'ralmaydi
    expect(nextAsk(withPlace(draftFromForm(form), "jobs", { value: "all", label: "Butun O'zbekiston" }), "jobs")).toBeNull();
  });
  it("matnda hudud aytilgan («Samarqandda oshpaz») — o'shanisi qoladi", () => {
    const d = withPlace(draftFromForm({ ...form, place: "samarkand", placeKnown: true, placeSaid: true }), "jobs", tashkent);
    expect(d.place).toBe("samarkand");
  });
  it("eslab qolingan viloyat — qatorda tanlangani ustun («Butun O'zbekiston» tanlansa — butun O'zbekiston)", () => {
    const remembered = draftFromForm({ ...form, place: "samarkand", placeKnown: true });
    expect(withPlace(remembered, "jobs", { value: "all", label: "Butun O'zbekiston" })).toMatchObject({ place: "all", placeKnown: true });
    expect(withPlace(remembered, "jobs", tashkent).place).toBe("tashkent-city");
  });
  it("«Kasbingiz qanday?» javobida aytilgan hudud — oldingisidan ustun; aytilmasa — oldingisi", () => {
    const before = { place: "all", placeKnown: true, placeSaid: false };
    expect(answerPlace(before, { place: "tashkent_city", placeKnown: true, placeSaid: true })).toEqual({ place: "tashkent_city", placeKnown: true, placeSaid: true });
    // javobda hudud yo'q, faqat eslab qolingan — oldingi tanlov saqlanadi
    expect(answerPlace(before, { place: "samarkand", placeKnown: true, placeSaid: false })).toEqual(before);
    // oldin hudud yo'q edi — eslab qolingani olinadi
    expect(answerPlace({ place: "all", placeKnown: false }, { place: "samarkand", placeKnown: true, placeSaid: false })).toMatchObject({ place: "samarkand", placeKnown: true });
  });
  it("«Masofaviy» — faqat ish qidirishda; ishchi qidirilsa hudud so'raladi", () => {
    const remote = { value: "remote", label: "Masofaviy" };
    expect(withPlace(draftFromForm(form), "jobs", remote).place).toBe("remote");
    const w = withPlace(draftFromForm({ ...form, mode: "workers" }), "workers", remote);
    expect(w.placeKnown).toBe(false);
    expect(nextAsk(w, "workers")).toBe("place");
  });
  it("hudud berilmagan — o'zgarmaydi", () => {
    const d = draftFromForm(form);
    expect(withPlace(d, "jobs")).toBe(d);
  });
});

describe("unknownWord — «X degan kasbni tushunmadim» faqat qisqa so'rovda (2026-12-09)", () => {
  it("qisqa: tushunilmagan so'z odam yozgandek ko'rsatiladi", () => {
    expect(unknownWord({ nodeId: null, profession: "kosmonavt", text: "Kosmonavt kerak" })).toBe("Kosmonavt");
    expect(unknownWord({ nodeId: null, profession: "kosmonavt", text: "Toshkentda kosmonavt bo'lib ishlamoqchiman" })).toBe("kosmonavt");
  });
  it("uzun gap (o'zini tanishtirish) — so'z ko'rsatilmaydi, oddiy savol beriladi", () => {
    expect(unknownWord({ nodeId: null, profession: "пиширганман", text: "Каримова Дилноза 1985.12.03 Москвада 10 йилдан ошик ишладим кафеда пиширганман нима" })).toBeUndefined();
  });
  it("kasb tushunilgan yoki so'z yo'q — hech narsa", () => {
    expect(unknownWord({ nodeId: "n1", profession: "Oshpaz", text: "oshpaz" })).toBeUndefined();
    expect(unknownWord({ nodeId: null, profession: " ", text: "salom" })).toBeUndefined();
  });
});

describe("bo'sh natija: mehmonga «Xabar olish» havolasi", () => {
  const d = { profession: "Oshpaz", text: "oshpaz kerak", place: "tashkent_city", anyProfession: false };
  const next = (href: string | null) => (href ? decodeURIComponent(href.split("next=")[1]!) : null);

  it("kirish oynasi → kirgach shu qidiruv (kasb va hudud bilan) qayta bajariladi", () => {
    const href = alertLoginHref(d, "oshpaz");
    expect(href).toMatch(/^\/auth\?next=/);
    expect(next(href)).toBe("/chat?q=Oshpaz&region=tashkent_city");
  });
  it("kasb tushunilmagan — yozilgan matn bilan", () => {
    expect(next(alertLoginHref({ ...d, profession: "" }, "korzinka  kassir"))).toBe("/chat?q=korzinka+kassir&region=tashkent_city");
  });
  it("butun O'zbekiston — region=all saqlanadi", () => {
    expect(next(alertLoginHref({ ...d, place: "all" }))).toBe("/chat?q=Oshpaz&region=all");
  });
  it("kasbsiz yoki bo'sh qidiruv — havola yo'q", () => {
    expect(alertLoginHref({ ...d, anyProfession: true })).toBeNull();
    expect(alertLoginHref({ ...d, profession: "", text: " " }, "")).toBeNull();
  });
  it("havola faqat ichki yo'l (tashqi manzil emas)", () => {
    expect(next(alertLoginHref({ ...d, profession: "https://evil.example" }))).toMatch(/^\/chat\?q=https%3A%2F%2Fevil.example/);
  });
});

describe("e'lon savollarida «Orqaga» (ega, 2026-12-28)", () => {
  const d0 = { said: "a" } as unknown as PostDraft;
  const d1 = { said: "b" } as unknown as PostDraft;
  type AskPart = Extract<AiPart, { kind: "post-ask" }>;
  const ask = (a: PostAsk, draft?: PostDraft, back?: AiPart, retry = false): AskPart => ({ kind: "post-ask", ask: a, ...(draft ? { draft } : {}), ...(back ? { back } : {}), ...(retry ? { retry } : {}) });
  const card = (back?: AiPart): AiPart => ({ kind: "post-preview", preview: {} as never, ...(back ? { back } : {}) });

  it("keyingi qadam boshqa savol yoki karta — javob berilayotgan savol; shu savol qayta — uning o'z manzili", () => {
    const prof = ask("post_profession", d0);
    expect(postBackFor(prof, "post_region")).toBe(prof);
    const region = ask("post_region", d1, prof);
    expect(postBackFor(region, "post_region")).toBe(prof);
    expect(postBackFor(region, "preview")).toBe(region);
    expect(postBackFor(null, "post_region")).toBeUndefined();
  });
  it("birinchi savolda — yo'q; viloyat savolidan — kasb savoliga, o'sha paytdagi e'lon bilan", () => {
    const prof = ask("post_profession", d0);
    expect(postBackTarget([{ ai: { kind: "reply", text: "x" } }, { ai: prof }])).toBeNull();
    const r = postBackTarget([{ ai: prof, answered: true }, {}, { ai: ask("post_region", d1, prof) }]);
    expect(r).toBe(prof);
  });
  it("orqaga qaytib, kasb qayta so'ralganda (tushunilmadi) — «Orqaga» yo'q: suhbatdagi keyingi viloyat savoliga qaytmaydi", () => {
    const prof = ask("post_profession", d0);
    const region = ask("post_region", d1, prof);
    const again = { ...prof };
    const retry = ask("post_profession", d0, postBackFor(again, "post_profession"), true);
    expect(postBackTarget([{ ai: prof, answered: true }, {}, { ai: region, answered: true }, {}, { ai: again, answered: true }, {}, { ai: retry }])).toBeNull();
  });
  it("kartadan — oxirgi savolga; kartadagi «Qo'shimcha» savolidan — kartaga", () => {
    const phone = ask("post_phone", d0);
    const c = card(phone);
    expect(postBackTarget([{ ai: phone, answered: true }, {}, { ai: c }])).toBe(phone);
    expect(postBackTarget([{ ai: c, answered: true }, {}, { ai: ask("post_age", d1, c) }])).toBe(c);
  });
  it("javob berilgan, kutilmoqda yoki eski (draft'siz) savol — yo'q", () => {
    const prof = ask("post_profession", d0);
    expect(postBackTarget([{ ai: ask("post_region", d1, prof), answered: true }])).toBeNull();
    expect(postBackTarget([{ ai: ask("post_region", d1, prof) }, { ai: { kind: "thinking" } }])).toBeNull();
    expect(postBackTarget([{ ai: ask("post_region", d1, ask("post_profession")) }])).toBeNull();
  });
});
