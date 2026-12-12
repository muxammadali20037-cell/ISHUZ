import { describe, expect, it } from "vitest";
import { jobPostingSalary } from "./salary-jsonld";

/** Search Console: «Отсутствует поле "maxValue" (в baseSalary.value)» — bitta chegarali maosh minValue'siz/maxValue'siz */
describe("JobPosting.baseSalary", () => {
  const q = (from: number | null, to: number | null) => jobPostingSalary(from, to, "MONTH")?.value as Record<string, unknown> | undefined;

  it("oraliq → minValue + maxValue (ikkalasi ham)", () => {
    expect(q(3_000_000, 5_000_000)).toEqual({ "@type": "QuantitativeValue", minValue: 3_000_000, maxValue: 5_000_000, unitText: "MONTH" });
    expect(q(5_000_000, 3_000_000)).toMatchObject({ minValue: 3_000_000, maxValue: 5_000_000 });
  });

  it("faqat \"…dan\" yoki teng → aniq value; yarim oraliq (faqat minValue) hech qachon chiqmaydi", () => {
    expect(q(4_000_000, null)).toEqual({ "@type": "QuantitativeValue", value: 4_000_000, unitText: "MONTH" });
    expect(q(4_000_000, 4_000_000)).toEqual({ "@type": "QuantitativeValue", value: 4_000_000, unitText: "MONTH" });
    for (const v of [q(4_000_000, null), q(4_000_000, 4_000_000)]) {
      expect(v).not.toHaveProperty("minValue");
      expect(v).not.toHaveProperty("maxValue");
    }
  });

  it("faqat \"…gacha\" yoki maoshsiz → baseSalary yo'q (ko'paytirib ko'rsatilmaydi)", () => {
    expect(jobPostingSalary(null, 6_000_000, "MONTH")).toBeUndefined();
    expect(jobPostingSalary(null, null, "MONTH")).toBeUndefined();
  });

  it("valyuta UZS", () => {
    expect(jobPostingSalary(1, 2, "DAY")).toMatchObject({ "@type": "MonetaryAmount", currency: "UZS" });
  });
});
