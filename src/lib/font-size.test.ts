import { describe, expect, it } from "vitest";
import { fontSizeAttr, parseFontSize } from "./font-size";

describe("harflar kattaligi", () => {
  it("cookie qiymati: faqat ma'lum kattaliklar, qolgani — oddiy", () => {
    expect(parseFontSize("xl")).toBe("xl");
    expect(parseFontSize("s")).toBe("s");
    expect(parseFontSize(undefined)).toBe("m");
    expect(parseFontSize("huge")).toBe("m");
    expect(parseFontSize("")).toBe("m");
  });
  it("oddiy kattalikda <html> atributi qo'yilmaydi", () => {
    expect(fontSizeAttr("m")).toBeUndefined();
    expect(fontSizeAttr("l")).toBe("l");
  });
});
