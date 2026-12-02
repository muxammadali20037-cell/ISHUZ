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
