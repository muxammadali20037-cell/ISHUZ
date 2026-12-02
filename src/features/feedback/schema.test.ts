import { describe, expect, it } from "vitest";
import { cleanPage, feedbackPreview, feedbackSchema } from "./schema";

describe("taklif va shikoyat — kirish tekshiruvi", () => {
  it("matn kesiladi va kamida 3 belgi; aloqa ixtiyoriy (bo'sh → null)", () => {
    const ok = feedbackSchema.parse({ kind: "suggestion", message: "  Maosh filtri kerak  ", contact: "  " });
    expect(ok).toMatchObject({ kind: "suggestion", message: "Maosh filtri kerak", contact: null, page: null });
    expect(feedbackSchema.safeParse({ kind: "complaint", message: " a " }).success).toBe(false);
    expect(feedbackSchema.safeParse({ kind: "other", message: "salom salom" }).success).toBe(false);
    expect(feedbackSchema.safeParse({ kind: "complaint", message: "x".repeat(2001) }).success).toBe(false);
  });
  it("sahifa — faqat sayt ichidagi yo'l", () => {
    expect(cleanPage("/jobs?q=oshpaz")).toBe("/jobs?q=oshpaz");
    expect(cleanPage("https://evil.example/x")).toBeNull();
    expect(cleanPage("//evil.example")).toBeNull();
    expect(cleanPage(`/${"a".repeat(400)}`)).toHaveLength(300);
  });
  it("adminga qisqa parcha — bitta qator", () => {
    expect(feedbackPreview("Birinchi qator\n\nikkinchi   qator")).toBe("Birinchi qator ikkinchi qator");
    expect(feedbackPreview("x".repeat(200))).toHaveLength(140);
  });
});

describe("0100 — rasm, bosilgan joy, xato va avtomatik ma'lumot", () => {
  const jpeg = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...new Array(200).fill(1)]).toString("base64")}`;
  it("rasm, bosilgan joy yoki xato bilan — matn ixtiyoriy", () => {
    expect(feedbackSchema.safeParse({ kind: "complaint", message: "", shot: jpeg }).success).toBe(true);
    expect(feedbackSchema.safeParse({ kind: "complaint", context: { target: { label: "Saqlash", tag: "button", x: 10, y: 20 } } }).success).toBe(true);
    expect(feedbackSchema.safeParse({ kind: "complaint", context: { error: "Internet aloqasi yo'q" } }).success).toBe(true);
    expect(feedbackSchema.safeParse({ kind: "complaint", message: "", context: { device: "phone" } }).success).toBe(false);
  });
  it("rasm — faqat JPEG data URL, katta emas", () => {
    expect(feedbackSchema.safeParse({ kind: "complaint", shot: "data:image/png;base64,AAAA" }).success).toBe(false);
    expect(feedbackSchema.safeParse({ kind: "complaint", shot: "https://evil.example/x.jpg" }).success).toBe(false);
    expect(feedbackSchema.safeParse({ kind: "complaint", shot: `data:image/jpeg;base64,${"A".repeat(700_000)}` }).success).toBe(false);
  });
  it("kontekst: noma'lum maydonlar tashlanadi, matnlar qisqartiriladi, telefon raqamlar yashiriladi", () => {
    const v = feedbackSchema.parse({
      kind: "complaint",
      message: "ishlamadi",
      context: {
        device: "phone",
        vp: "390x844",
        secret: "x",
        error: "Raqam +998 90 123 45 67 topilmadi",
        errors: [{ k: "js", m: "x".repeat(300), p: "/jobs", s: 4 }],
        target: { label: "Qo'ng'iroq 901234567", tag: "button", x: 1, y: 2 },
      },
    });
    expect(v.context).not.toHaveProperty("secret");
    expect(v.context?.error).toBe("Raqam +••• •• ••• •• •• topilmadi");
    expect(v.context?.target?.label).toBe("Qo'ng'iroq •••••••••");
    expect(v.context?.errors?.[0]?.m).toHaveLength(160);
    expect(feedbackSchema.safeParse({ kind: "complaint", message: "salom", context: { vp: "katta" } }).success).toBe(false);
    expect(feedbackSchema.safeParse({ kind: "complaint", message: "salom", context: { errors: new Array(6).fill({ k: "js", m: "a", p: "/", s: 1 }) } }).success).toBe(false);
  });
});
