import { describe, expect, it } from "vitest";
import uz from "../../../messages/uz/masters.json";
import { masterServiceKeys } from "./services";
import { suggestServices, type SuggestEntry } from "./suggest";

const NAMES: Record<string, string> = {
  computer: "Kompyuter, telefon va orgtexnika", cleaning: "Tozalash xizmati", catering: "Ketring va oshpaz", plumber: "Santexnik",
  ac: "Konditsioner ustasi", auto: "Avto ustasi", tutor: "Repetitor va kurslar", other: "Boshqa xizmatlar",
};
const svc = uz.svc as Record<string, Record<string, string>>;
const ENTRIES: SuggestEntry[] = Object.entries(NAMES).map(([slug, name]) => ({ slug, name, services: masterServiceKeys(slug).map((k) => svc[slug]![k]!) }));
const top = (q: string) => suggestServices(q, ENTRIES)[0];

describe("xizmat qidiruvi (yozayotganda variantlar)", () => {
  it("aniq xizmat va uning turi", () => {
    expect(top("print")).toEqual({ slug: "computer", service: "Printer ta'miri" });
    expect(top("printer ustasi")).toEqual({ slug: "computer", service: "Printer ta'miri" });
    expect(top("принтер")).toEqual({ slug: "computer", service: "Printer ta'miri" });
    expect(top("gilam")).toEqual({ slug: "cleaning", service: "Gilam yuvish" });
    expect(top("kartrij")).toEqual({ slug: "computer", service: "Kartridj zapravka" });
    expect(top("ingliz")).toEqual({ slug: "tutor", service: "Ingliz tili" });
  });

  it("tur nomi yoki kalit so'z bo'yicha ham", () => {
    expect(suggestServices("ketring", ENTRIES)).toContainEqual({ slug: "catering", service: null });
    expect(suggestServices("santexnikman", ENTRIES)).toContainEqual({ slug: "plumber", service: null });
    expect(suggestServices("konditsoner", ENTRIES)).toContainEqual({ slug: "ac", service: null });
  });

  it("bo'sh yoki ma'nosiz — hech narsa; ko'pi bilan 8 ta", () => {
    expect(suggestServices("", ENTRIES)).toEqual([]);
    expect(suggestServices("a", ENTRIES)).toEqual([]);
    expect(suggestServices("zzqqxx", ENTRIES)).toEqual([]);
    expect(suggestServices("ta", ENTRIES).length).toBeLessThanOrEqual(8);
  });
});
