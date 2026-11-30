import { describe, expect, it } from "vitest";
import { quickChip, quickCountsFrom } from "./quick-counts";

describe("bosh sahifa tezkor bo'limlari — sonlar", () => {
  it("0 — tugma yashiriladi, > 0 — son bilan", () => {
    const c = { new: 21, daily: 0, remote: 3 };
    expect(quickChip(c, "daily")).toEqual({ hidden: true, count: 0 });
    expect(quickChip(c, "remote")).toEqual({ hidden: false, count: 3 });
    expect(quickChip(c, "new")).toEqual({ hidden: false, count: 21 });
  });

  it("sanalmaydigan bo'lim yoki sonlar o'qilmadi — tugma sonsiz qoladi (soxta raqam yo'q)", () => {
    expect(quickChip({ new: 5 }, "students")).toEqual({ hidden: false, count: null });
    expect(quickChip(null, "daily")).toEqual({ hidden: false, count: null });
    expect(quickChip({ daily: Number.NaN }, "daily")).toEqual({ hidden: false, count: null });
    expect(quickChip({ daily: -1 }, "daily")).toEqual({ hidden: false, count: null });
  });

  it("rejimga mos sonlar: ish izlovchi — vakansiyalar, ish beruvchi — ishchilar", () => {
    const jobs = { total: 21, daily: 0, remote: 2 };
    const workers = { total: 27, experienced: 9 };
    expect(quickCountsFrom("jobs", jobs, workers)).toEqual({ new: 21, daily: 0, remote: 2 });
    expect(quickCountsFrom("workers", jobs, workers)).toEqual({ workers: 27, experienced: 9 });
    expect(quickCountsFrom("jobs", null, workers)).toBeNull();
    expect(quickCountsFrom("workers", jobs, null)).toBeNull();
  });
});
