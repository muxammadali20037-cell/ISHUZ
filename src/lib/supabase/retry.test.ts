import { describe, expect, it, vi } from "vitest";
import { retryOnStatementTimeout } from "./retry";

describe("retryOnStatementTimeout", () => {
  it("timeout (57014) — bir marta qayta urinadi", async () => {
    const run = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } })
      .mockResolvedValueOnce({ data: [1], error: null });
    await expect(retryOnStatementTimeout(run)).resolves.toEqual({ data: [1], error: null });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("ikkinchi marta ham timeout — natija qaytadi (cheksiz aylanmaydi)", async () => {
    const timeout = { data: null, error: { code: "57014" } };
    const run = vi.fn().mockResolvedValue(timeout);
    await expect(retryOnStatementTimeout(run)).resolves.toBe(timeout);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("muvaffaqiyat yoki boshqa xato — qayta urinmaydi", async () => {
    const ok = vi.fn().mockResolvedValue({ data: [], error: null });
    await retryOnStatementTimeout(ok);
    expect(ok).toHaveBeenCalledTimes(1);
    const other = vi.fn().mockResolvedValue({ data: null, error: { code: "42501" } });
    await retryOnStatementTimeout(other);
    expect(other).toHaveBeenCalledTimes(1);
  });
});
