/**
 * Fiskal chek ma'lumoti (Payme Merchant API, CheckPerformTransaction → result.detail): har to'lovda bitta xizmat qatori —
 * nomi, narxi (tiyin), soni, IKPU (MXIK) kodi, qadoq kodi, QQS foizi. Kodlar buxgalterdan (Vercel env: PAYME_FISCAL_*);
 * bo'lmasa — null va detail yuborilmaydi. Sof modul — testlanadi. docs/PAYMENTS_LAUNCH.md §3.
 */
export interface FiscalConfig {
  code?: string;
  packageCode?: string;
  vat?: number;
}

export interface FiscalPayment {
  purpose: string;
  plan: string | null;
  amount: number;
}

export interface PaymeDetail {
  receipt_type: 0;
  items: { title: string; price: number; count: 1; code: string; package_code: string; vat_percent: number }[];
}

const PLAN = { basic: "Oddiy", boost: "Tezkor", max: "Maksimal" } as const;

/** Chekdagi xizmat nomi (o'zbekcha; chek tili — kassa sozlamasi) */
export function fiscalTitle(p: Pick<FiscalPayment, "purpose" | "plan">): string {
  const plan = p.plan && p.plan in PLAN ? PLAN[p.plan as keyof typeof PLAN] : null;
  const withPlan = (base: string) => (plan ? `${base} (${plan})` : base);
  switch (p.purpose) {
    case "vacancy_publish":
      return withPlan("Ish topdim: vakansiya e'lonini joylash");
    case "worker_listing":
      return withPlan("Ish topdim: ishchi e'lonini joylash");
    case "worker_promotion":
      return "Ish topdim: profilni TOP qilish";
    case "contact_unlock":
      return "Ish topdim: nomzod raqamini ochish";
    case "wallet_topup":
      return "Ish topdim: xizmatlar uchun oldindan to'lov";
    default:
      return "Ish topdim: e'lon xizmati";
  }
}

/** Payme detail (summa so'mda → tiyin). Kodlar to'liq bo'lmasa — null */
export function paymeDetail(p: FiscalPayment, cfg: FiscalConfig): PaymeDetail | null {
  if (!cfg.code || !cfg.packageCode || !(p.amount > 0)) return null;
  return {
    receipt_type: 0,
    items: [{ title: fiscalTitle(p), price: p.amount * 100, count: 1, code: cfg.code, package_code: cfg.packageCode, vat_percent: cfg.vat ?? 0 }],
  };
}

/**
 * SetFiscalData (Payme → biz): OFD ro'yxatdan o'tkazgan chek. Jadval `payment_receipts` (0095) qatoriga aylantiradi.
 * Havola faqat soliq.uz dagi https (boshqasi — null: foydalanuvchiga begona havola ko'rsatilmaydi). Uzun/noto'g'ri
 * qiymatlar kesiladi yoki tashlanadi — chek baribir saqlanadi (Payme qayta yubormasin).
 */
export interface PaymeReceipt {
  status_code: number | null;
  message: string | null;
  terminal_id: string | null;
  receipt_id: string | null;
  fiscal_sign: string | null;
  qr_code_url: string | null;
  receipt_date: string | null;
}

/** https://ofd.soliq.uz/... (yoki boshqa *.soliq.uz) — aks holda null */
export function safeReceiptUrl(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 1000) return null;
  try {
    const u = new URL(v);
    const host = u.hostname.toLowerCase();
    // href — me'yorlangan ko'rinish (kichik harfli domen, "/" yo'l): bazadagi tekshiruv bilan aynan mos
    return u.protocol === "https:" && (host === "soliq.uz" || host.endsWith(".soliq.uz")) && !u.username && !u.password && u.port === "" ? u.href : null;
  } catch {
    return null;
  }
}

export function paymeReceipt(fiscalData: Record<string, unknown>): PaymeReceipt {
  const text = (v: unknown, max: number) => (typeof v === "string" || (typeof v === "number" && Number.isFinite(v)) ? String(v).trim().slice(0, max) || null : null);
  const code = fiscalData.status_code;
  return {
    status_code: typeof code === "number" && Number.isInteger(code) ? code : typeof code === "string" && /^-?\d{1,9}$/.test(code) ? Number(code) : null,
    message: text(fiscalData.message, 500),
    terminal_id: text(fiscalData.terminal_id, 100),
    receipt_id: text(fiscalData.receipt_id, 100),
    fiscal_sign: text(fiscalData.fiscal_sign, 100),
    qr_code_url: safeReceiptUrl(fiscalData.qr_code_url),
    receipt_date: text(fiscalData.date, 40),
  };
}
