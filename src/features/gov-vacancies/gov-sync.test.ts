import { describe, expect, it, vi } from "vitest";
import { buildBrowserBundle, configFromEnv } from "../../../scripts/gov-sync/browser-bundle.mjs";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fetcher = require("../../../scripts/gov-sync/fetcher.cjs") as {
  govSync: (o: Record<string, unknown>) => Promise<Record<string, unknown>>;
  osonishItem: (v: Record<string, unknown>) => {
    item: Record<string, unknown>;
    detail: Record<string, unknown>;
  };
  davxizmatItem: (v: Record<string, unknown>) => {
    item: Record<string, unknown>;
    detail: Record<string, unknown>;
  };
  isPersonTin: (t: string) => boolean;
  listItem: (v: Record<string, unknown>) => Record<string, unknown>;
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
    const body = init?.body ? (JSON.parse(init.body) as Record<string, unknown>) : null;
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
    if (url.endsWith("/gov_import_need_details")) return json((needPasses[pass++] ?? []).map((external_id) => ({ external_id })));
    if (url.endsWith("/gov_import_details")) return json((body?.p_rows as unknown[]).length);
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
    const needs = calls.filter((c) => c.url.endsWith("/gov_import_need_details"));
    expect(needs).toHaveLength(3);
    expect(needs[0]!.body).toMatchObject({ p_limit: 1000 });
    const rows = calls.filter((c) => c.url.endsWith("/gov_import_details")).flatMap((c) => c.body!.p_rows as { id: number; phones: string[] }[]);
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

describe("jismoniy shaxs STIR'i", () => {
  it("14 raqamli JShShIR va 4–7 bilan boshlanadigan 9 raqamli STIR — shaxs; 2/3 bilan — tashkilot", () => {
    expect(fetcher.isPersonTin("31234567890123")).toBe(true);
    expect(fetcher.isPersonTin("412345678")).toBe(true);
    expect(fetcher.isPersonTin("612345678")).toBe(true);
    expect(fetcher.isPersonTin("300000001")).toBe(false);
    expect(fetcher.isPersonTin("201301759")).toBe(false);
    const out = fetcher.listItem({
      id: 9,
      position_name: "Sotuvchi",
      company_name: "ALIYEV VALI",
      company_tin: "512345678",
    });
    expect(out).toMatchObject({ c: "", tin: "", p: 1 });
  });
});

describe("osonish.uz → import", () => {
  const base = {
    id: 154082,
    title: "Kassir",
    company_tin: "300000003",
    company: { id: 1, name: '"SAVDO" MCHJ', tin: "300000003", logo_url: null },
    soato_district: "1726277",
    min_salary: 4000000,
    max_salary: 5000000,
    created_at: "2026-12-25T14:31:16.000000Z",
    info: "<p>Kassada <b>ishlash</b>&nbsp;va hisobot</p>",
    work_experiance: 2,
    hr: {
      id: 5,
      fio: "HR XODIMI ISMI",
      phone: "+998901112233",
      phone_verified_at: "x",
    },
    additional_phone: "+998",
    creator: { id: 7, full_name: "YARATUVCHI" },
    mmk_position: { id: 1, position_name: "Кассир" },
  };
  it("faqat ruxsat etilgan maydonlar; HR ismi yuborilmaydi; bo'sh qo'shimcha raqam tashlanadi", () => {
    const { item, detail } = fetcher.osonishItem(base);
    expect(item).toEqual({
      id: 154082,
      t: "Kassir",
      tr: "Кассир",
      c: '"SAVDO" MCHJ',
      tin: "300000003",
      p: 0,
      s7: "1726277",
      sal: 4000000,
      rate: null,
      d: "2026-12-25",
    });
    expect(detail).toMatchObject({
      id: 154082,
      duties: "Kassada ishlash va hisobot",
      experience: "2",
      phones: ["+998901112233"],
    });
    expect(JSON.stringify({ item, detail })).not.toContain("HR XODIMI");
    expect(JSON.stringify({ item, detail })).not.toContain("YARATUVCHI");
  });
  it("jismoniy shaxs: ismi va STIR yuborilmaydi", () => {
    const { item } = fetcher.osonishItem({
      ...base,
      company_tin: "412345678",
      company: { name: "ALIYEV VALI", tin: "412345678" },
    });
    expect(item).toMatchObject({ c: "", tin: "", p: 1 });
  });
});

describe("vacancy.gov.uz → import", () => {
  it("hudud matni, muddat; maosh 0 — yo'q", () => {
    const { item, detail } = fetcher.davxizmatItem({
      id: 165062,
      extID: 173659,
      region: "Toshkent shahri  , Bektemir tumani",
      organization: "Toshkent shahar narkologiya shifoxonasi",
      position_name: "Bosh xisobchi",
      position_salary: 0,
      position_rate: 1.0,
      date_start: "2026-12-26T00:00:00",
      date_stop: "2026-12-30T23:59:59.999999",
      tin: "301741153",
      experience: 3,
    });
    expect(item).toMatchObject({
      id: 165062,
      t: "Bosh xisobchi",
      c: "Toshkent shahar narkologiya shifoxonasi",
      tin: "301741153",
      p: 0,
      reg: "Toshkent shahri  , Bektemir tumani",
      sal: null,
      d: "2026-12-26",
    });
    expect(detail).toEqual({
      id: 165062,
      experience: "3",
      date_stop: "2026-12-30",
    });
  });
});

describe("govSync: osonish.uz — sahifalar, manba nomi, batafsil ro'yxatdan", () => {
  it("hamma sahifalar o'tiladi, har RPC'da p_source, oxirida to'liq yakunlash", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 1000 });
    const calls: Call[] = [];
    const json = (data: unknown) => ({
      ok: true,
      status: 200,
      json: async () => data,
    });
    const row = (id: number) => ({
      id,
      title: "Kassir",
      company_tin: "300000003",
      company: { name: "X MCHJ" },
      soato_district: "1726277",
      created_at: "2026-12-25T00:00:00Z",
      hr: { phone: "+998901112233" },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: { body?: string }) => {
        const body = init?.body ? (JSON.parse(init.body) as Record<string, unknown>) : null;
        calls.push({ url, body });
        if (url.startsWith("https://osonish.uz/api/v1/vacancies")) {
          const page = Number(new URL(url).searchParams.get("page"));
          return json({
            data: {
              data: page === 1 ? [row(1), row(2)] : [row(3)],
              last_page: 2,
            },
          });
        }
        if (url.endsWith("/gov_import_batch")) return json({ items: (body?.p_items as unknown[]).length });
        if (url.endsWith("/gov_import_details")) return json((body?.p_rows as unknown[]).length);
        if (url.endsWith("/gov_import_finish")) return json({ active: 3 });
        throw new Error("kutilmagan: " + url);
      }),
    );
    const r = await fetcher.govSync({
      source: "osonish",
      supabaseUrl: "https://x.supabase.co",
      anonKey: "a",
      token: "t".repeat(40),
      log: () => {},
    });
    vi.unstubAllGlobals();
    vi.useRealTimers();
    expect(r).toMatchObject({
      source: "osonish",
      pages: 2,
      items: 3,
      complete: true,
      detailed: 3,
    });
    const rpcs = calls.filter((c) => c.url.includes("/rest/v1/rpc/"));
    expect(rpcs.every((c) => c.body?.p_source === "osonish")).toBe(true);
    expect(calls.some((c) => c.url.includes("gov_import_need_details"))).toBe(false);
    expect(rpcs.at(-1)).toMatchObject({ body: { p_complete: true } });
  }, 20000);

  it("noma'lum manba — xato", async () => {
    await expect(fetcher.govSync({ source: "boshqa", dry: true })).rejects.toThrow();
  });
});

describe("browser-bundle: manba (GOV_SOURCE)", () => {
  const GOV_CFG = JSON.stringify({ supabaseUrl: "https://x.supabase.co", anonKey: "a", token: "t" });
  it("GOV_SOURCE sozlamaga va tayyor kodga tushadi", () => {
    const cfg = configFromEnv({ GOV_CFG, GOV_SOURCE: "osonish" });
    expect(cfg).toMatchObject({ source: "osonish", token: "t" });
    expect(buildBrowserBundle(cfg)).toContain('"source":"osonish"');
  });
  it("GOV_SOURCE yo'q — ish.mehnat.uz (manba ko'rsatilmaydi)", () => {
    expect(configFromEnv({ GOV_CFG }).source).toBeUndefined();
  });
  it("noto'g'ri manba yoki to'liq bo'lmagan sozlama — xato", () => {
    expect(() => configFromEnv({ GOV_CFG, GOV_SOURCE: "boshqa" })).toThrow();
    expect(() => configFromEnv({ GOV_CFG: JSON.stringify({ token: "t" }) })).toThrow();
  });
});

describe("govSync: vaqt chegarasi (57014) — qayta urinadi", () => {
  it("bitta 57014 dan keyin davom etadi", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 5000 });
    let failed = false;
    const json = (data: unknown, ok = true, status = 200) => ({ ok, status, json: async () => data });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: { body?: string }) => {
        const body = init?.body ? (JSON.parse(init.body) as Record<string, unknown>) : null;
        if (url.startsWith("https://vacancy.gov.uz/")) return json({ count: 1, results: [{ id: 5, position_name: "Hamshira", organization: "Shifoxona", tin: "300000001", region: "Toshkent shahri , Chilonzor tumani", date_start: "2026-12-26T00:00:00" }] });
        if (url.endsWith("/gov_import_batch")) {
          if (!failed) {
            failed = true;
            return json({ code: "57014", message: "canceling statement due to statement timeout" }, false, 500);
          }
          return json({ items: (body?.p_items as unknown[]).length });
        }
        if (url.endsWith("/gov_import_details")) return json(1);
        if (url.endsWith("/gov_import_finish")) return json({ active: 1 });
        throw new Error("kutilmagan: " + url);
      }),
    );
    const r = await fetcher.govSync({ source: "davxizmat", supabaseUrl: "https://x.supabase.co", anonKey: "a", token: "t".repeat(40), log: () => {} });
    vi.unstubAllGlobals();
    vi.useRealTimers();
    expect(failed).toBe(true);
    expect(r).toMatchObject({ items: 1, complete: true });
  }, 30000);
});
