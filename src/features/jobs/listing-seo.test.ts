import { describe, expect, it } from "vitest";
import { listingExamples, listingSlugsWithJobs, professionPagesWithJobs } from "./listing-seo";

const categories = [
  { id: "c1", slug: "construction" },
  { id: "c2", slug: "it" },
  { id: "c3", slug: "medicine" },
];
const regions = [
  { id: "r1", slug: "tashkent_city" },
  { id: "r2", slug: "samarkand" },
];

describe("listingSlugsWithJobs", () => {
  it("faqat e'loni bor soha va hududlar; ma'lumotnoma tartibi saqlanadi", () => {
    const res = listingSlugsWithJobs(
      [
        { category_id: "c3", region_id: "r1", is_remote: false },
        { category_id: "c1", region_id: "r1", is_remote: false },
        { category_id: null, region_id: null, is_remote: null },
      ],
      categories,
      regions,
    );
    expect(res).toEqual({ categories: ["construction", "medicine"], regions: ["tashkent_city"] });
  });

  it("masofaviy e'lon bo'lsa — hamma hudud sahifasi bo'sh emas (qidiruv masofaviyni har hududda ko'rsatadi)", () => {
    const res = listingSlugsWithJobs([{ category_id: "c2", region_id: null, is_remote: true }], categories, regions);
    expect(res).toEqual({ categories: ["it"], regions: ["tashkent_city", "samarkand"] });
  });

  it("e'lon yo'q — hech narsa", () => {
    expect(listingSlugsWithJobs([], categories, regions)).toEqual({ categories: [], regions: [] });
  });
});

describe("listingExamples", () => {
  it("takrorsiz, bo'sh joylar tozalangan, ko'pi bilan 3 ta", () => {
    expect(listingExamples(["Quruvchi", "quruvchi ", "  Hamshira", "", "Sartarosh", "Tokar"])).toEqual(["Quruvchi", "Hamshira", "Sartarosh"]);
  });

  it("uzun nom qisqartiriladi", () => {
    const [one] = listingExamples(["Sotuvchi kerak, Chilonzor tumani, kunduzgi smena, oylik 4 mln"]);
    expect(one!.length).toBeLessThanOrEqual(40);
    expect(one!.endsWith("…")).toBe(true);
  });
});

describe("professionPagesWithJobs", () => {
  const nodes = [
    { id: "n1", slug: "quruvchi", category_id: "c1" },
    { id: "n2", slug: "hamshira", category_id: "c3" },
    { id: "n3", slug: "yetim", category_id: "c-yoq" },
  ];
  it("faqat kamida 3 ta e'lonli kasb; soha slug'i bilan", () => {
    const v = (node: string) => ({ category_id: null, region_id: null, is_remote: false, profession_node_id: node });
    const res = professionPagesWithJobs([v("n1"), v("n1"), v("n1"), v("n2"), v("n2"), v("n3"), v("n3"), v("n3")], nodes, categories);
    expect(res).toEqual([{ category: "construction", profession: "quruvchi" }]);
  });
});
