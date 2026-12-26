import { describe, expect, it, vi } from "vitest";
import { buildBrowserBundle } from "../../../scripts/gov-sync/browser-bundle.mjs";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fetcher = require("../../../scripts/gov-sync/fetcher.cjs") as {
  govSync: (o: Record<string, unknown>) => Promise<Record<string, unknown>>;
};

type Call = { url: string; body: Record<string, unknown> | null };

/** ish.mehnat.uz va Supabase RPC'larining soxta javoblari: 1 sahifa ro'yxat, keyin batafsil kerak bo'lganlar */
function fakeFetch(needPasses: number[][]) {
  const calls: Call[] = [];
  let pass = 0;
  const json = (data: unknown) => ({
    ok: true,
    status: 200,
    json: async () => data,
  });
  const fn = vi.fn(async (url: string, init?: { body?: string }) => {
    const body = init?.body
      ? (JSON.parse(init.body) as Record<string, unknown>)
      : null;
    calls.push({ url, body });
    if (url.includes("/vacancies?"))
      return json({
        data: {
          data: [
            {
              id: 1,
              position_name: "Haydovchi",
              date_start: new Date().toISOString().slice(0, 10),
            },
          ],
          next_page_url: null,
        },
      });
    if (/\/vacancies\/\d+$/.test(url))
      return json({
        data: { position_duties: "x", phones: ["+998901112233"] },
      });
    if (url.endsWith("/gov_import_batch")) return json({ items: 1 });
    if (url.endsWith("/gov_import_finish")) return json({ active: 1 });
    if (url.endsWith("/gov_import_need_details"))
      return json(
        (needPasses[pass++] ?? []).map((external_id) => ({ external_id })),
      );
    if (url.endsWith("/gov_import_details"))
      return json((body?.p_rows as unknown[]).length);
    throw new Error("kutilmagan: " + url);
  });
  return { fn, calls };
}

describe("govSync: batafsil — 1000 tadan o'tishlar", () => {
  it("kerak bo'lganlar tugaguncha so'raydi va har birini saqlaydi", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 1000 });
    const { fn, calls } = fakeFetch([[11, 12, 13, 14], [15]]);
    vi.stubGlobal("fetch", fn);
    const progress: unknown[] = [];
    const r = await fetcher.govSync({
      supabaseUrl: "https://x.supabase.co",
      anonKey: "a",
      token: "t".repeat(40),
      details: 20000,
      log: () => {},
      onProgress: (p: unknown) => progress.push(p),
    });
    vi.unstubAllGlobals();
    vi.useRealTimers();
    expect(r).toMatchObject({
      items: 1,
      complete: true,
      detailed: 5,
      failed: 0,
    });
    const needs = calls.filter((c) =>
      c.url.endsWith("/gov_import_need_details"),
    );
    expect(needs).toHaveLength(3);
    expect(needs[0]!.body).toMatchObject({ p_limit: 1000 });
    const rows = calls
      .filter((c) => c.url.endsWith("/gov_import_details"))
      .flatMap((c) => c.body!.p_rows as { id: number; phones: string[] }[]);
    expect(rows.map((x) => x.id)).toEqual([11, 12, 13, 14, 15]);
    expect(rows[0]!.phones).toEqual(["+998901112233"]);
    expect(progress.length).toBeGreaterThan(0);
  }, 20000);
});

describe("browser-bundle", () => {
  it("sozlamani kodga qo'yadi, Node blokini olib tashlaydi va sintaksis to'g'ri", () => {
    const code = buildBrowserBundle({
      supabaseUrl: "https://x.supabase.co",
      anonKey: "a",
      token: "t",
    }) as string;
    expect(code).toContain('"supabaseUrl":"https://x.supabase.co"');
    expect(code).not.toContain("require.main");
    expect(code).not.toContain("process.exit");
    expect(() => new Function(code)).not.toThrow();
  });
});
