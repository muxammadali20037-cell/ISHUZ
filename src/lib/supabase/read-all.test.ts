import { describe, expect, it, vi } from "vitest";
import { PAGE_ROWS, readAll } from "./read-all";

/** Soxta PostgREST: `total` ta qator, bir javobda ko'pi bilan 1000 (`max_rows`) */
function fake(total: number, failAt?: number) {
  const calls: [number, number][] = [];
  const page = vi.fn((from: number, to: number) => {
    calls.push([from, to]);
    if (failAt !== undefined && from >= failAt) return Promise.resolve({ data: null, error: { message: "boom" } });
    const end = Math.min(to, from + PAGE_ROWS - 1, total - 1);
    const data = end >= from ? Array.from({ length: end - from + 1 }, (_, i) => from + i) : [];
    return Promise.resolve({ data, error: null });
  });
  return { page, calls };
}

describe("readAll — PostgREST 1000 qator chegarasidan o'tib o'qish", () => {
  it("2 500 qator — 3 sahifa, hammasi, chegaraga yetmagan", async () => {
    const f = fake(2500);
    const r = await readAll("t", f.page, 50_000);
    expect(r.rows).toHaveLength(2500);
    expect(new Set(r.rows).size).toBe(2500);
    expect(r.capped).toBe(false);
    expect(f.calls).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });

  it("aynan 1000 qator — ikkinchi (bo'sh) sahifa so'raladi, capped emas", async () => {
    const f = fake(1000);
    const r = await readAll("t", f.page, 50_000);
    expect(r.rows).toHaveLength(1000);
    expect(r.capped).toBe(false);
    expect(f.calls).toHaveLength(2);
  });

  it("chegara (cap) — undan ortiq o'qilmaydi, capped = true", async () => {
    const f = fake(10_000);
    const r = await readAll("t", f.page, 2500);
    expect(r.rows).toHaveLength(2500);
    expect(r.capped).toBe(true);
    expect(f.calls.at(-1)).toEqual([2000, 2499]);
  });

  it("qatorlar chegaradan kam, lekin oxirgi sahifa to'liq emas — capped emas", async () => {
    const f = fake(2300);
    const r = await readAll("t", f.page, 2500);
    expect(r.rows).toHaveLength(2300);
    expect(r.capped).toBe(false);
  });

  it("xato — nomi bilan Error", async () => {
    await expect(readAll("payments", fake(5000, 1000).page, 50_000)).rejects.toThrow("payments: boom");
  });
});
