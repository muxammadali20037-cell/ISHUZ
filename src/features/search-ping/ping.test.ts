import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

/** Soxta baza: app_settings (holat) va vacancies (o'zgarishlar) */
const db = {
  state: null as unknown,
  rows: [] as { slug: string; status: string; updated_at: string; expires_at: string | null }[],
  saved: [] as unknown[],
};
function table(name: string) {
  const q: Record<string, unknown> = {};
  const chain = () => q;
  Object.assign(q, {
    select: chain,
    eq: chain,
    gt: chain,
    order: chain,
    limit: async () => ({ data: db.rows, error: null }),
    maybeSingle: async () => ({ data: name === "app_settings" && db.state ? { value: db.state } : null, error: null }),
    upsert: async (v: { value: unknown }) => {
      db.saved.push(v.value);
      return { error: null };
    },
  });
  return q;
}
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: table }) }));

const env = { APP_URL: "https://ishtopdim.uz", INDEXNOW_KEY: "abcd1234abcd1234" as string | undefined, GOOGLE_INDEXING_SA_JSON: undefined as string | undefined };
vi.mock("@/lib/env", () => ({ getServerEnv: () => env }));

const fetchMock = vi.fn();

beforeEach(() => {
  db.state = { since: "2026-12-01T04:00:00Z", googleDay: null, googleCount: 0 };
  db.rows = [{ slug: "kassir-1", status: "active", updated_at: "2026-12-01T05:00:00Z", expires_at: null }];
  db.saved = [];
  env.APP_URL = "https://ishtopdim.uz";
  env.INDEXNOW_KEY = "abcd1234abcd1234";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe("runSearchPing", () => {
  it("yangi vakansiya — IndexNow'ga yuboriladi, holat oldinga suriladi", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    const { runSearchPing } = await import("./ping");
    const r = await runSearchPing();
    expect(r).toMatchObject({ enabled: true, changes: 1, indexNow: "sent", google: "off" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1].body)).urlList).toEqual(["https://ishtopdim.uz/jobs/kassir-1"]);
    expect(db.saved.at(-1)).toMatchObject({ since: "2026-12-01T05:00:00Z" });
  });

  it("tarmoq xatosi (5xx) — holat joyida, keyingi yugurish qayta yuboradi", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }));
    const { runSearchPing } = await import("./ping");
    const r = await runSearchPing();
    expect(r.indexNow).toBe("failed");
    expect(db.saved.at(-1)).toMatchObject({ since: "2026-12-01T04:00:00Z" });
  });

  it("sozlama xatosi (4xx, masalan noto'g'ri kalit) — holat oldinga (bir xil manzillar cheksiz qayta yuborilmaydi)", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 403 }));
    const { runSearchPing } = await import("./ping");
    await runSearchPing();
    expect(db.saved.at(-1)).toMatchObject({ since: "2026-12-01T05:00:00Z" });
  });

  it("lokal stend yoki kalitsiz — hech narsa yuborilmaydi", async () => {
    const { runSearchPing } = await import("./ping");
    env.APP_URL = "http://localhost:3300";
    expect(await runSearchPing()).toMatchObject({ enabled: false });
    env.APP_URL = "https://ishtopdim.uz";
    env.INDEXNOW_KEY = undefined;
    expect(await runSearchPing()).toMatchObject({ enabled: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
