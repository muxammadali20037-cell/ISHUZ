import { describe, expect, it } from "vitest";
import { makeT } from "../../lib/i18n/translate";
import { renderNotification } from "./render";

const uz = makeT("uz");
const ru = makeT("ru");

describe("renderNotification", () => {
  it("application_received: moslik darajasi ko'rsatilmaydi (ega, 2026-11-22: \"moslik umuman kerak emas\")", () => {
    const r = renderNotification("application_received", { vacancy_title: "Kassir", worker_name: "Ali V.", match_score: 95 }, uz, "uz");
    expect(r.title).toBe("Yangi ariza: Kassir");
    expect(r.body).toBe("Ali V. ariza yubordi");
    expect(r.icon).toBe("application");
    expect(renderNotification("application_received", { vacancy_title: "Kassir", worker_name: "Ali V.", match_score: 60 }, ru, "ru").body).toBe("Ali V. отправил(а) отклик");
  });

  it("still_looking (0104): bitta yoki bir nechta e'lon — «Hali ish qidiryapsizmi?»", () => {
    const one = renderNotification("system", { kind: "still_looking", count: 1 }, uz, "uz");
    expect(one.title).toBe("Hali ish qidiryapsizmi?");
    expect(one.body).toContain("E'loningiz ishchilar ro'yxatida turibdi");
    const many = renderNotification("system", { kind: "still_looking", count: 3 }, uz, "uz");
    expect(many.body).toContain("3 ta e'loningiz");
    expect(renderNotification("system", { kind: "still_looking", count: 2 }, ru, "ru").title).toBe("Вы всё ещё ищете работу?");
  });

  it("job_digest (0120): kasb va viloyat bo'yicha yangi ishlar — har tilda katalog nomi, davlat bazasi ulushi, to'xtatish yo'li", () => {
    const p = { kind: "job_digest", count: 5, own: 2, gov: 3, label: "Payvandchi", label_ru: "Сварщик", label_en: "Welder", region: "Toshkent shahri", region_ru: "г. Ташкент", region_oz: "Тошкент шаҳри" };
    const r = renderNotification("system", p, uz, "uz");
    expect(r.title).toBe("«Payvandchi» bo'yicha yangi ishlar");
    expect(r.body).toBe("Toshkent shahri: 5 ta yangi vakansiya. Shundan 3 tasi — davlat bazalaridan (ish.mehnat.uz va boshqalar). Ish topsangiz, e'loningizni to'xtatib qo'ying — bu xabarlar ham to'xtaydi.");
    expect(r.icon).toBe("match_vacancy");
    const ruR = renderNotification("system", p, ru, "ru");
    expect(ruR.title).toBe("Новые вакансии: «Сварщик»");
    expect(ruR.body).toContain("г. Ташкент — новых вакансий: 5.");
    const oz = renderNotification("system", p, makeT("oz"), "oz");
    expect(oz.title).toBe("«Пайвандчи» бўйича янги ишлар");
    expect(oz.body).toContain("Тошкент шаҳри:");
    // faqat sayt vakansiyalari, viloyatsiz; o'zi yozgan kasb (tarjimasi yo'q) — asl matn
    const own = renderNotification("system", { kind: "job_digest", count: 1, own: 1, gov: 0, label: "Sartarosh-stilist" }, ru, "ru");
    expect(own.title).toBe("Новые вакансии: «Sartarosh-stilist»");
    expect(own.body).toBe("Новых вакансий: 1. Нашли работу — приостановите объявление, и эти сообщения прекратятся.");
    expect(renderNotification("system", { kind: "job_digest", count: 2, own: 0, gov: 2, label: "Haydovchi" }, uz, "uz").body).toContain("Hammasi davlat bazalaridan");
  });

  it("application_received: familiyasi bo'sh — 'Botir .' emas, 'Botir'", () => {
    const r = renderNotification("application_received", { vacancy_title: "Buxgalter", worker_name: "Botir .", match_score: 97 }, uz, "uz");
    expect(r.body).toBe("Botir ariza yubordi");
  });

  it("application_received: foizsiz", () => {
    const r = renderNotification("application_received", { vacancy_title: "Kassir", worker_name: "Ali V.", match_score: null }, uz, "uz");
    expect(r.body).toBe("Ali V. ariza yubordi");
  });

  it("application_status: holat enum orqali tarjima qilinadi", () => {
    const r = renderNotification("application_status", { vacancy_title: "Kassir", company_name: "Anor Market", status: "interview" }, uz, "uz");
    expect(r.title).toBe("Ariza holati: Suhbatga chaqirildi");
    expect(r.body).toBe("Kassir · Anor Market");
    expect(r.icon).toBe("status");
  });

  it("application_status: withdrawn → ish beruvchi matni", () => {
    const r = renderNotification("application_status", { vacancy_title: "Kassir", status: "withdrawn" }, uz, "uz");
    expect(r.title).toBe("Nomzod arizasini qaytarib oldi");
    expect(r.body).toBe("Kassir");
  });

  it("offer_received: maosh oralig'i formatlanadi", () => {
    const r = renderNotification("offer_received", { title: "Sotuvchi", company_name: "Anor Market", salary_from: 4000000, salary_to: 6000000 }, uz, "uz");
    expect(r.title).toBe("Yangi ish taklifi");
    expect(r.body).toBe("Anor Market: Sotuvchi · 4 000 000 – 6 000 000 so'm");
    expect(r.icon).toBe("offer");
  });

  it("offer_received: faqat 'dan' maosh (ru)", () => {
    const r = renderNotification("offer_received", { title: "Продавец", company_name: "Anor Market", salary_from: 4000000 }, ru, "ru");
    expect(r.body).toBe("Anor Market: Продавец · от 4 000 000 сум");
  });

  it("offer_response: accepted/declined sarlavhalari", () => {
    expect(renderNotification("offer_response", { title: "Sotuvchi", worker_name: "Ali Valiyev", status: "accepted" }, uz, "uz").title).toBe("Taklif qabul qilindi");
    const d = renderNotification("offer_response", { title: "Sotuvchi", worker_name: "Ali Valiyev", status: "declined" }, uz, "uz");
    expect(d.title).toBe("Taklif rad etildi");
    expect(d.body).toBe("Ali Valiyev · Sotuvchi");
  });

  it("new_message: preview bo'sh bo'lsa — biriktirma matni", () => {
    const withText = renderNotification("new_message", { sender_name: "Ali Valiyev", preview: "Salom!", conversation_id: "x" }, uz, "uz");
    expect(withText.title).toBe("Ali Valiyev");
    expect(withText.body).toBe("Salom!");
    const noText = renderNotification("new_message", { sender_name: "Bobur Karimov", preview: "" }, uz, "uz");
    expect(noText.body).toBe("Yangi xabar yubordi");
    expect(noText.icon).toBe("message");
  });

  it("vacancy_expiring: sana Toshkent vaqtida", () => {
    const r = renderNotification("vacancy_expiring", { vacancy_title: "Kassir", expires_at: "2026-10-03T20:30:00+00:00" }, ru, "ru");
    expect(r.title).toBe("Срок вакансии истекает");
    expect(r.body).toContain("«Kassir»");
    expect(r.body).toContain("4 октября"); // 20:30 UTC = 01:30 Toshkent (keyingi kun)
  });

  it("new_matching_vacancy / new_matching_worker", () => {
    expect(renderNotification("new_matching_vacancy", { vacancy_title: "Kassir", score: 87 }, uz, "uz").body).toBe("Juda mos. Batafsil ko'ring va ariza yuboring.");
    expect(renderNotification("new_matching_vacancy", { vacancy_title: "Kassir" }, uz, "uz").body).toBe("Batafsil ko'ring va ariza yuboring.");
    const w = renderNotification("new_matching_worker", { vacancy_title: "Kassir", worker_name: "Ali V.", score: 91 }, uz, "uz");
    expect(w.body).toBe("Ali V. · «Kassir» · Juda mos");
    expect(renderNotification("new_matching_worker", { vacancy_title: "Kassir", count: 3, workers: [{ name: "Ali V.", score: 55 }] }, uz, "uz").body).toBe("«Kassir» uchun · eng yaxshisi: Mos");
    expect(w.icon).toBe("match_worker");
  });

  it("verification_result: tur va izoh", () => {
    const ok = renderNotification("verification_result", { type: "company", status: "verified", note: null }, uz, "uz");
    expect(ok.title).toBe("Tasdiqlash muvaffaqiyatli o'tdi");
    expect(ok.body).toBe("Kompaniya");
    const bad = renderNotification("verification_result", { type: "tin", status: "rejected", note: "Hujjat noaniq" }, uz, "uz");
    expect(bad.title).toBe("Tasdiqlash rad etildi");
    expect(bad.body).toBe("STIR · Hujjat noaniq");
  });

  it("review_received", () => {
    const r = renderNotification("review_received", { review_id: "r1", rating: 5 }, uz, "uz");
    expect(r.body).toBe("Baho: 5 / 5");
    expect(r.icon).toBe("review");
  });

  it("system: payload sarlavhasi va tanasi; bo'lmasa — standart sarlavha", () => {
    const r = renderNotification("system", { title: "Texnik ishlar", body: "Bugun 23:00 da" }, uz, "uz");
    expect(r).toEqual({ title: "Texnik ishlar", body: "Bugun 23:00 da", icon: "system" });
    expect(renderNotification("system", {}, uz, "uz").title).toBe("Tizim xabari");
    expect(renderNotification("system", null, ru, "ru").title).toBe("Системное сообщение");
  });

  it("noto'g'ri payload turlari buzmaydi", () => {
    expect(renderNotification("application_received", "oops", uz, "uz").title).toBe("Yangi ariza: ");
    expect(renderNotification("review_received", [1, 2], uz, "uz").body).toBe("Baho:  / 5");
  });

  it("interview_invite: vaqt va joy Toshkent vaqtida", () => {
    const r = renderNotification("interview_invite", { vacancy_title: "Kassir", company_name: "Anor", interview_at: "2026-10-03T05:30:00+00:00", interview_place: "Chilonzor 5" }, uz, "uz");
    expect(r.body).toBe("Anor sizni «Kassir» bo'yicha suhbatga taklif qildi\n🗓 03.10.2026 10:30\n📍 Chilonzor 5");
    const moved = renderNotification("interview_invite", { vacancy_title: "Kassir", rescheduled: true }, ru, "ru");
    expect(moved.title).toBe("Собеседование перенесено");
  });

  it("saved_search va contact_request (system)", () => {
    expect(renderNotification("system", { kind: "saved_search", label: "Oshpaz", count: 3 }, uz, "uz").body).toBe("«Oshpaz» bo'yicha 3 ta yangi vakansiya chiqdi.");
    expect(renderNotification("system", { kind: "contact_request", name: "Kafe" }, uz, "uz").title).toBe("Telefon raqamingizni so'rashdi");
  });

  it("system/security_alert va telegram_relinked", () => {
    const a = renderNotification("system", { kind: "security_alert", event_type: "auth.otp_bruteforce", severity: "high", action: "restricted" }, uz, "uz");
    expect(a.title).toBe("Xavfsizlik ogohlantirishi");
    expect(a.body).toBe("auth.otp_bruteforce · daraja: high · chora: restricted");
    expect(renderNotification("system", { kind: "telegram_relinked" }, ru, "ru").title).toBe("Telegram изменён");
  });

  it("system/weekly_report: hafta raqamlari, o'tgan hafta bilan solishtirib (faqat sonlar)", () => {
    const cur = { employers: 5, vacancies: 12, applications: 30, activeVacancies: 20, visitors: 54, topBuyers: 2, repeatBuyers: 1, revenue: 158000 };
    const prev = { employers: 3, vacancies: 9, applications: 18, activeVacancies: 20, visitors: 44, topBuyers: 0, repeatBuyers: 0, revenue: 0 };
    const r = renderNotification("system", { kind: "weekly_report", from: "2026-11-16", to: "2026-11-22", cur, prev }, uz, "uz");
    expect(r.title).toBe("Haftalik raqamlar: 16-noyabr – 22-noyabr");
    expect(r.body.split("\n")).toEqual([
      "Yangi ish beruvchilar: 5 (oldingi hafta: 3)",
      "Yangi vakansiyalar: 12 (oldingi hafta: 9)",
      "Arizalar: 30 (oldingi hafta: 18)",
      "Bir faol vakansiyaga arizalar: 1.5",
      "Tashrifchilar: 54 (oldingi hafta: 44)",
      "TOP sotib olganlar: 2 (oldingi hafta: 0)",
      "Qayta to'laganlar: 1 (oldingi hafta: 0)",
      "Tushum: 158 000 so'm (oldingi hafta: 0 so'm)",
    ]);
    // chegaraga yetgan tashrifchilar "+" bilan; o'tgan hafta yo'q bo'lsa — qavssiz
    const capped = renderNotification("system", { kind: "weekly_report", from: "2026-11-16", to: "2026-11-22", cur: { ...cur, visitors: 50000, visitorsCapped: true } }, ru, "ru");
    expect(capped.body).toContain("Посетители: 50 000+");
    expect(capped.body).not.toContain("неделей ранее");
  });

  it("system/daily_changes: bugungi o'zgarishlar ro'yxati; bo'sh kun — qisqa matn; ko'p bo'lsa — «yana N ta»", () => {
    const r = renderNotification("system", { kind: "daily_changes", day: "2026-12-12", items: ["Android ilova: tez ochilish", "Kartada «Bog'lanish» tugmasi"], more: 0 }, uz, "uz");
    expect(r.title).toBe("Bugungi o'zgarishlar: 12-dekabr");
    expect(r.body.split("\n")).toEqual(["• Android ilova: tez ochilish", "• Kartada «Bog'lanish» tugmasi"]);
    expect(r.icon).toBe("system");
    expect(renderNotification("system", { kind: "daily_changes", day: "2026-12-13", items: [] }, uz, "uz").body).toBe("Bugun saytda o'zgarish bo'lmadi.");
    expect(renderNotification("system", { kind: "daily_changes", day: "2026-12-13", items: ["A"], more: 4 }, ru, "ru").body).toBe("• A\n… и ещё 4");
  });

  it("system/ai_worker_alert: ish beruvchiga mos nomzod (telefonsiz), ru — ruscha nomlar", () => {
    const payload = {
      kind: "ai_worker_alert", name: "Ali V.", profession: "Oshpaz", profession_ru: "Повар",
      region: "Toshkent shahri, Chilonzor", region_ru: "г. Ташкент, Чиланзар", experience: "2_3y", salary: 5000000,
    };
    const r = renderNotification("system", payload, uz, "uz");
    expect(r.title).toBe("🤖 Sizga mos yangi nomzod: Oshpaz");
    expect(r.body).toContain("Ali V. · Toshkent shahri, Chilonzor · ");
    expect(r.body).toContain("kutgan maoshi 5 000 000 so'm");
    expect(r.icon).toBe("match_worker");
    const rr = renderNotification("system", payload, ru, "ru");
    expect(rr.title).toBe("🤖 Новый подходящий кандидат: Повар");
    expect(rr.body).toContain("г. Ташкент, Чиланзар");
    expect(renderNotification("system", { kind: "ai_worker_alert", profession: "Oshpaz" }, uz, "uz").body).toBe("");
  });

  it("AI PRO xabari: maosh davri bilan ('/kun', '/мес'); davr noma'lum bo'lsa — avvalgidek", () => {
    const base = { kind: "ai_alert", title: "Yuk tashuvchi", who: "Ombor", region: "Toshkent", salary_from: 250_000, salary_to: null };
    expect(renderNotification("system", { ...base, salary_type: "daily" }, uz, "uz").body).toMatch(/250 000 .+\/kun$/);
    expect(renderNotification("system", { ...base, salary_from: 6_000_000, salary_type: "monthly" }, ru, "ru").body).toMatch(/6 000 000 .+\/мес$/);
    expect(renderNotification("system", base, uz, "uz").body).not.toMatch(/\/(kun|oy)$/);
    expect(renderNotification("system", { ...base, negotiable: true, salary_type: "daily" }, uz, "uz").body).toMatch(/Kelishiladi$/);
  });
});

