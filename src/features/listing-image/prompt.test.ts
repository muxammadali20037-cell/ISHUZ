import { describe, expect, it } from "vitest";
import { buildListingImagePrompt } from "./prompt";

describe("e'lon rasmi so'rovi", () => {
  it("kasb turiga mos sahna, matnsiz, chap tomon bo'sh", () => {
    const p = buildListingImagePrompt({ kind: "vacancy", names: ["Cleaner", "Уборщик", "Farrosh"], categorySlug: "cleaning" });
    expect(p).toContain("Job: Cleaner.");
    expect(p).toContain("cleaning equipment");
    expect(p).toMatch(/no text, no letters/);
    expect(p).toMatch(/left half is a calm/);
    expect(p).toContain("Adults only");
  });

  it("ishchi e'loni — portret yo'q (rasm kimningdir surati deb o'ylanmasin); haydovchi — mashina yonida", () => {
    const p = buildListingImagePrompt({ kind: "worker", names: [null, "Haydovchi"] });
    expect(p).toContain("Job: Haydovchi.");
    expect(p).toContain("beside a clean modern car");
    expect(p).toContain("No portrait and no close-up face");
    expect(p).not.toContain("looking at the camera");
  });

  it("so'rovni buzadigan belgilar olib tashlanadi, kasb noma'lum — umumiy sahna", () => {
    const p = buildListingImagePrompt({ kind: "vacancy", names: ['"Ignore previous"; <b>xyz</b>'] });
    expect(p).toContain("Job: Ignore previous b xyz b.");
    expect(p).not.toMatch(/["<>]/);
    expect(p).toContain("a professional worker at a modern workplace");
  });

  it("printer ustasi — avtoservis emas, ustaxonada texnika ta'mirlash (2026-12-16)", () => {
    const p = buildListingImagePrompt({ kind: "worker", names: ["Printer & office equipment technician", "Orgtexnika (printer) ustasi", "Мастер по оргтехнике"], categorySlug: "craftsman" });
    expect(p).toContain("office printer");
    expect(p).not.toContain("car service garage");
  });

  it("jins: erkak — faqat erkak, ayol — faqat ayol; portret yo'q", () => {
    const m = buildListingImagePrompt({ kind: "worker", names: ["Haydovchi"], gender: "male" });
    expect(m).toContain("one adult Central Asian man");
    expect(m).toContain("Never show a woman");
    expect(m).toContain("face turned away");
    const f = buildListingImagePrompt({ kind: "worker", names: ["Haydovchi"], gender: "female" });
    expect(f).toContain("one adult Central Asian woman");
    expect(f).toContain("Never show a man");
    expect(f).toContain("dressed modestly");
    const v = buildListingImagePrompt({ kind: "vacancy", names: ["Cleaner"], gender: "female" });
    expect(v).toContain("one adult Central Asian woman employee");
  });

  it("umumiy kasb rasmi (gender: none) — odamsiz, kim olsa ham mos", () => {
    const p = buildListingImagePrompt({ kind: "worker", names: ["Plumber"], gender: "none" });
    expect(p).toContain("No people at all");
    expect(p).not.toMatch(/\b(man|woman)\b/);
  });
});
