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

const env = {
  APP_URL: "https://ishtopdim.uz",
  INDEXNOW_KEY: "abcd1234abcd1234" as string | undefined,
  GOOGLE_INDEXING_SA_JSON: undefined as string | undefined,
  GOOGLE_WIF_AUDIENCE: undefined as string | undefined,
  GOOGLE_INDEXING_SA_EMAIL: undefined as string | undefined,
};
const AUD = "//iam.googleapis.com/projects/1050081624340/locations/global/workloadIdentityPools/vercel/providers/vercel";
const SA = "search-ping@ish-topdim.iam.gserviceaccount.com";
/** Soxta OIDC tokeni (imzosiz; faqat `iss` o'qiladi) */
const OIDC = `x.${Buffer.from(JSON.stringify({ iss: "https://oidc.vercel.com/ali-c56b" })).toString("base64url")}.y`;
vi.mock("@/lib/env", () => ({ getServerEnv: () => env }));

const fetchMock = vi.fn();

beforeEach(() => {
  db.state = { since: "2026-12-01T04:00:00Z", googleDay: null, googleCount: 0 };
  db.rows = [{ slug: "kassir-1", status: "active", updated_at: "2026-12-01T05:00:00Z", expires_at: null }];
  db.saved = [];
  env.APP_URL = "https://ishtopdim.uz";
  env.INDEXNOW_KEY = "abcd1234abcd1234";
  env.GOOGLE_WIF_AUDIENCE = undefined;
  env.GOOGLE_INDEXING_SA_EMAIL = undefined;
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

  describe("Google — kalitsiz (Vercel OIDC → federatsiya)", () => {
    beforeEach(() => {
      env.INDEXNOW_KEY = undefined;
      env.GOOGLE_WIF_AUDIENCE = AUD;
      env.GOOGLE_INDEXING_SA_EMAIL = SA;
    });

    it("OIDC → STS → xizmat hisobi tokeni → Indexing API; maxfiy kalit kerak emas", async () => {
      fetchMock.mockImplementation(async (url: string) => {
        if (url.startsWith("https://sts.googleapis.com")) return Response.json({ access_token: "federated-1" });
        if (url.includes(":generateAccessToken")) return Response.json({ accessToken: "sa-1" });
        return new Response("{}", { status: 200 });
      });
      const { runSearchPing } = await import("./ping");
      const r = await runSearchPing({ oidcToken: OIDC });
      expect(r).toMatchObject({ enabled: true, changes: 1, indexNow: "off", google: { sent: 1, failed: 0, skipped: 0 } });
      const [sts, imp, pub] = fetchMock.mock.calls;
      expect(JSON.parse(String(sts![1].body))).toMatchObject({ audience: AUD, subjectToken: OIDC, subjectTokenType: "urn:ietf:params:oauth:token-type:jwt" });
      expect(imp![0]).toBe(`https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(SA)}:generateAccessToken`);
      expect(imp![1].headers).toMatchObject({ authorization: "Bearer federated-1" });
      expect(JSON.parse(String(imp![1].body)).scope).toEqual(["https://www.googleapis.com/auth/indexing"]);
      expect(pub![0]).toBe("https://indexing.googleapis.com/v3/urlNotifications:publish");
      expect(pub![1].headers).toMatchObject({ authorization: "Bearer sa-1" });
      expect(JSON.parse(String(pub![1].body))).toEqual({ url: "https://ishtopdim.uz/jobs/kassir-1", type: "URL_UPDATED" });
      expect(db.saved.at(-1)).toMatchObject({ since: "2026-12-01T05:00:00Z", googleCount: 1 });
    });

    it("OIDC tokeni yo'q — Google o'tkaziladi, xato otmaydi; holat oldinga (sozlama xatosi)", async () => {
      const prev = process.env.VERCEL_OIDC_TOKEN;
      delete process.env.VERCEL_OIDC_TOKEN;
      const { runSearchPing } = await import("./ping");
      const r = await runSearchPing();
      expect(r.google).toEqual({ sent: 0, failed: 1, skipped: 0 });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(db.saved.at(-1)).toMatchObject({ since: "2026-12-01T05:00:00Z" });
      if (prev !== undefined) process.env.VERCEL_OIDC_TOKEN = prev;
    });

    it("STS 5xx — holat joyida (qayta urinish); 400 (issuer mos emas) — oldinga, logda faqat issuer", async () => {
      const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
      fetchMock.mockResolvedValue(new Response("busy", { status: 503 }));
      const { runSearchPing } = await import("./ping");
      await runSearchPing({ oidcToken: OIDC });
      expect(db.saved.at(-1)).toMatchObject({ since: "2026-12-01T04:00:00Z" });

      fetchMock.mockResolvedValue(new Response('{"error":"invalid_grant"}', { status: 400 }));
      await runSearchPing({ oidcToken: OIDC });
      expect(db.saved.at(-1)).toMatchObject({ since: "2026-12-01T05:00:00Z" });
      const logged = errors.mock.calls.map((c) => c.join(" ")).join("\n");
      expect(logged).toContain("iss: https://oidc.vercel.com/ali-c56b");
      expect(logged).not.toContain(OIDC);
      errors.mockRestore();
    });
  });
});
