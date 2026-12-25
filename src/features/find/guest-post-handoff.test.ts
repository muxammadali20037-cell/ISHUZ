import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Mehmon e'loni kirish orqali yo'qolmaydi (0106): "Joylash" bosilganda javoblar serverda (kalit havolada, bazada xeshi),
 * kirgandan keyin bir marta olinadi — boshqa brauzerda ochilsa ham.
 */
const session = vi.hoisted(() => ({ value: null as null | { userId: string; profile: { is_blocked: boolean } } }));
const store = vi.hoisted(() => ({ rows: [] as { id: string; secret_hash: string; answers: unknown; created_at: string }[], rate: true }));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "10.0.0.1" }) }));
vi.mock("@/features/auth/session", () => ({ getSession: async () => session.value }));
vi.mock("@/lib/rate-limit", () => ({ allowRate: async () => store.rate }));
vi.mock("@/features/post/actions", () => ({ publishWorkerListing: vi.fn() }));
// kirmasdan joylash va botga havola (2026-12-25) — bu testda ishlatilmaydi
vi.mock("@/features/post/publish-core", () => ({ publishWorkerAs: vi.fn() }));
vi.mock("@/features/post/guest-owner", () => ({ runAsGuest: vi.fn() }));
vi.mock("@/features/post/bot-handoff", () => ({ createBotPostLink: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }));
vi.mock("@/lib/supabase/public", () => ({ PUBLIC_FEED_TAG: "feed" }));
vi.mock("@/features/alerts/queries", () => ({ getAlertSubscriptions: vi.fn() }));
vi.mock("@/lib/reference", () => ({ getRegions: vi.fn(async () => []) }));
vi.mock("./quick-post-core", () => ({ buildPreview: vi.fn(), preparePost: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      insert: (row: { secret_hash: string; answers: unknown }) => ({
        select: () => ({
          single: async () => {
            const r = { id: "4b0c7a52-6f4c-4f3e-9c55-1d2e3f4a5b6c", created_at: new Date().toISOString(), ...row };
            store.rows.push(r);
            return { data: { id: r.id }, error: null };
          },
        }),
      }),
      delete: () => {
        const conds: Record<string, string> = {};
        const q = {
          lt: () => Promise.resolve({ data: null, error: null }),
          eq: (k: string, v: string) => {
            conds[k] = v;
            return q;
          },
          select: () => ({
            maybeSingle: async () => {
              const i = store.rows.findIndex((r) => r.id === conds.id && r.secret_hash === conds.secret_hash);
              if (i < 0) return { data: null, error: null };
              const [r] = store.rows.splice(i, 1);
              return { data: { answers: r!.answers, created_at: r!.created_at }, error: null };
            },
          }),
        };
        return q;
      },
    }),
  }),
}));

const { stashGuestPost, claimGuestPost } = await import("./quick-post-actions");

const answers = {
  professionId: "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
  firstName: "Sinov",
  lastName: "",
  regionId: "1c2d3e4f-5061-4b7c-8d9e-0f1a2b3c4d5e",
  districtId: null,
  experience: "3plus",
  phone: "+998900000001",
  phone2: null,
  notes: [],
};

describe("mehmon e'loni: kirishdan oldin serverda, kirgach bir marta", () => {
  beforeEach(() => {
    store.rows = [];
    store.rate = true;
    session.value = null;
  });

  it("mehmon saqlaydi — kalit havolada, bazada faqat xeshi; kirgach bir marta olinadi", async () => {
    const res = await stashGuestPost({ ...answers, imageDraft: "2c3d4e5f-6071-4c8d-9eaf-1b2c3d4e5f60" });
    expect(res.ok).toBe(true);
    const token = res.ok ? res.data.token : "";
    expect(token).toMatch(/^[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/);
    const secret = token.split(".")[1]!;
    expect(store.rows[0]!.secret_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(store.rows[0]!.secret_hash).not.toContain(secret);
    // rasm qoralamasi mehmonda bo'lmaydi
    expect(store.rows[0]!.answers).toMatchObject({ phone: "+998900000001", imageDraft: null });

    // kirmagan — ololmaydi (nusxa joyida qoladi)
    expect(await claimGuestPost(token)).toEqual({ ok: false, error: "not_authenticated" });
    expect(store.rows).toHaveLength(1);

    session.value = { userId: "u1", profile: { is_blocked: false } };
    const got = await claimGuestPost(token);
    expect(got.ok && got.data).toMatchObject({ firstName: "Sinov", experience: "3plus" });
    // bir martalik
    expect(store.rows).toHaveLength(0);
    expect(await claimGuestPost(token)).toEqual({ ok: false, error: "expired" });
  });

  it("noto'g'ri kalit — olinmaydi; eskirgan (1 soatdan) — olinmaydi", async () => {
    const res = await stashGuestPost(answers);
    const token = res.ok ? res.data.token : "";
    session.value = { userId: "u1", profile: { is_blocked: false } };
    expect(await claimGuestPost(`${token.split(".")[0]}.${"x".repeat(43)}`)).toEqual({ ok: false, error: "expired" });
    expect(await claimGuestPost("bad")).toEqual({ ok: false, error: "validation" });
    store.rows[0]!.created_at = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
    expect(await claimGuestPost(token)).toEqual({ ok: false, error: "expired" });
  });

  it("kirgan foydalanuvchi, noto'g'ri javoblar yoki limit — saqlanmaydi", async () => {
    session.value = { userId: "u1", profile: { is_blocked: false } };
    expect(await stashGuestPost(answers)).toEqual({ ok: false, error: "already_authenticated" });
    session.value = null;
    expect(await stashGuestPost({ ...answers, phone: "123" })).toEqual({ ok: false, error: "validation" });
    store.rate = false;
    expect(await stashGuestPost(answers)).toEqual({ ok: false, error: "rate_limited" });
    expect(store.rows).toHaveLength(0);
  });
});
