import { describe, expect, it } from "vitest";
import { fiscalTitle, paymeDetail, paymeReceipt, safeReceiptUrl } from "./fiscal";

const cfg = { code: "11111111111111111", packageCode: "1111111", vat: 0 };

describe("fiskal chek (Payme detail)", () => {
  it("kodlar to'liq bo'lsa — bitta xizmat qatori, narx tiyinda", () => {
    expect(paymeDetail({ purpose: "vacancy_publish", plan: "boost", amount: 24_500 }, cfg)).toEqual({
      receipt_type: 0,
      items: [{ title: "Ish topdim: vakansiya e'lonini joylash (Tezkor)", price: 2_450_000, count: 1, code: cfg.code, package_code: cfg.packageCode, vat_percent: 0 }],
    });
  });
  it("kod yoki qadoq kodi bo'lmasa — null (detail yuborilmaydi, avvalgidek)", () => {
    expect(paymeDetail({ purpose: "vacancy_publish", plan: "boost", amount: 24_500 }, {})).toBeNull();
    expect(paymeDetail({ purpose: "vacancy_publish", plan: "boost", amount: 24_500 }, { code: cfg.code })).toBeNull();
    expect(paymeDetail({ purpose: "vacancy_publish", plan: "boost", amount: 0 }, cfg)).toBeNull();
  });
  it("QQS ko'rsatilmasa — 0 (YaTT aylanma solig'ida)", () => {
    expect(paymeDetail({ purpose: "contact_unlock", plan: null, amount: 5_000 }, { code: cfg.code, packageCode: cfg.packageCode })!.items[0]!.vat_percent).toBe(0);
  });
  it("xizmat nomlari", () => {
    expect(fiscalTitle({ purpose: "worker_listing", plan: "max" })).toBe("Ish topdim: ishchi e'lonini joylash (Maksimal)");
    expect(fiscalTitle({ purpose: "vacancy_publish", plan: "basic" })).toBe("Ish topdim: vakansiya e'lonini joylash (Oddiy)");
    expect(fiscalTitle({ purpose: "contact_unlock", plan: "basic" })).toBe("Ish topdim: nomzod raqamini ochish");
    expect(fiscalTitle({ purpose: "wallet_topup", plan: null })).toBe("Ish topdim: xizmatlar uchun oldindan to'lov");
    expect(fiscalTitle({ purpose: "something_new", plan: null })).toBe("Ish topdim: e'lon xizmati");
  });
});

describe("SetFiscalData cheki", () => {
  it("Payme yuborgan chek → jadval qatori (raqamlar matnga, sana o'zgarmaydi)", () => {
    expect(
      paymeReceipt({
        receipt_id: 2421,
        status_code: 0,
        message: "",
        terminal_id: "EZ000000000030",
        fiscal_sign: "514343190161",
        qr_code_url: "https://ofd.soliq.uz/check?t=EZ000000000030&r=2421&c=20231122153012&s=514343190161",
        date: "20231122153012",
      }),
    ).toEqual({
      status_code: 0,
      message: null,
      terminal_id: "EZ000000000030",
      receipt_id: "2421",
      fiscal_sign: "514343190161",
      qr_code_url: "https://ofd.soliq.uz/check?t=EZ000000000030&r=2421&c=20231122153012&s=514343190161",
      receipt_date: "20231122153012",
    });
  });

  it("noto'g'ri qiymatlar tashlanadi yoki kesiladi — chek baribir saqlanadi", () => {
    const r = paymeReceipt({ status_code: "x", message: "a".repeat(900), receipt_id: { a: 1 }, qr_code_url: "javascript:alert(1)" });
    expect(r.status_code).toBeNull();
    expect(r.message).toHaveLength(500);
    expect(r.receipt_id).toBeNull();
    expect(r.qr_code_url).toBeNull();
    expect(paymeReceipt({ status_code: "-1" }).status_code).toBe(-1);
  });

  it("havola faqat soliq.uz dagi https", () => {
    expect(safeReceiptUrl("https://ofd.soliq.uz/check?t=1")).not.toBeNull();
    expect(safeReceiptUrl("https://soliq.uz/check")).not.toBeNull();
    expect(safeReceiptUrl("https://OFD.Soliq.UZ")).toBe("https://ofd.soliq.uz/");
    for (const bad of ["http://ofd.soliq.uz/check", "https://ofd.soliq.uz.evil.com/check", "https://evilsoliq.uz/check", "https://user:pw@ofd.soliq.uz/", "https://ofd.soliq.uz:8443/", "ofd.soliq.uz/check", 42, null]) {
      expect(safeReceiptUrl(bad), String(bad)).toBeNull();
    }
  });
});
