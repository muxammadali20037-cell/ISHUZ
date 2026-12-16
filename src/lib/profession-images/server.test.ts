import { beforeEach, describe, expect, it, vi } from "vitest";

/** Kasb rasmi: OpenAI (e'lon rasmi bilan bir xil), navbat bazada, tekshiruvdan o'tgani saqlanadi; xatoda eski rasm qoladi */
const env = vi.hoisted(() => ({ value: { OPENAI_API_KEY: "sk-test", SUPABASE_SERVICE_ROLE_KEY: "srv" } as Record<string, string | undefined> }));
const rpc = vi.hoisted(() => vi.fn());
const upload = vi.hoisted(() => vi.fn(async (...args: unknown[]) => ({ error: null, args })));
const updates = vi.hoisted(() => [] as Record<string, unknown>[]);
const verdict = vi.hoisted(() => ({ value: "allow" as string }));
const current = vi.hoisted(() => ({ value: { attempts: 1, image_url: null as string | null } }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ getServerEnv: () => env.value, publicEnv: { NEXT_PUBLIC_SUPABASE_URL: "http://x", NEXT_PUBLIC_SUPABASE_ANON_KEY: "a" } }));
vi.mock("@/lib/ai/usage", () => ({ logAiUsage: vi.fn(async () => undefined) }));
vi.mock("@/features/moderation/service", () => ({ checkGeneratedImage: vi.fn(async () => verdict.value) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc,
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        in: async () => ({ data: [], error: null }),
        maybeSingle: async () => ({
          data:
            table === "profession_nodes"
              ? { id: "n1", kind: "profession", name_en: "Cook", name_ru: "Повар", name_uz: "Oshpaz", path: [], category: { slug: "food" } }
              : current.value,
          error: null,
        }),
        update: (row: Record<string, unknown>) => {
          updates.push(row);
          return q;
        },
        then: (ok: (v: { data: null; error: null }) => unknown) => Promise.resolve({ data: null, error: null }).then(ok),
      };
      return q;
    },
    storage: { from: () => ({ upload, getPublicUrl: (p: string) => ({ data: { publicUrl: `https://cdn.example/${p}` } }) }) },
  }),
}));

const { backfillProfessionImages, ensureProfessionImages, generateProfessionImage, imageGenConfig } = await import("./server");

describe("kasb rasmi (generateProfessionImage)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updates.length = 0;
    env.value = { OPENAI_API_KEY: "sk-test", SUPABASE_SERVICE_ROLE_KEY: "srv" };
    verdict.value = "allow";
    current.value = { attempts: 1, image_url: null };
    rpc.mockResolvedValue({ data: "ok", error: null });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ data: [{ b64_json: Buffer.from("jpeg").toString("base64") }] }), { status: 200 })));
  });

  it("provayder: OpenAI birinchi (e'lon rasmlari kaliti), bo'lmasa Gemini, ikkalasi yo'q — null", () => {
    expect(imageGenConfig()?.kind).toBe("openai");
    env.value = { IMAGE_GEN_API_KEY: "g", SUPABASE_SERVICE_ROLE_KEY: "srv" };
    expect(imageGenConfig()?.kind).toBe("gemini");
    env.value = {};
    expect(imageGenConfig()).toBeNull();
  });

  it("navbat → OpenAI (yuzsiz e'lon sahnasi) → tekshiruv → yangi nom bilan saqlanadi → ready", async () => {
    const res = await generateProfessionImage("n1", "u1");
    expect(res).toEqual({ ok: true, url: expect.stringMatching(/^https:\/\/cdn\.example\/n1-\d+\.jpg$/) });
    const [, args] = rpc.mock.calls[0]!;
    expect(rpc.mock.calls[0]![0]).toBe("claim_profession_image_by");
    expect(args).toMatchObject({ p_node_id: "n1", p_owner: "u1", p_batch: false, p_force: false, p_model: "gpt-image-2.6-flare" });
    expect(args.p_prompt).toMatch(/Job: Cook\./);
    // umumiy rasm — har kim oladi: odamsiz (erkak ham, ayol ham mos — 2026-12-16)
    expect(args.p_prompt).toMatch(/No people at all/);
    const body = JSON.parse(String((vi.mocked(fetch).mock.calls[0]![1] as RequestInit).body));
    expect(body).toMatchObject({ size: "1536x1024", output_format: "jpeg" });
    expect(upload.mock.calls[0]![0]).toMatch(/^n1-\d+\.jpg$/);
    expect(updates.at(-1)).toMatchObject({ status: "ready", last_error: null });
  });

  it("navbat bermasa — generatsiya yo'q (chegara, band, tayyor)", async () => {
    for (const code of ["user_limit", "busy", "exists", "forbidden"]) {
      rpc.mockResolvedValueOnce({ data: code, error: null });
      expect(await generateProfessionImage("n1", "u1", { batch: true })).toEqual({ ok: false, error: code });
    }
    expect(fetch).not.toHaveBeenCalled();
    expect(rpc.mock.calls[0]![1]).toMatchObject({ p_batch: true });
  });

  it("moderatsiyadan o'tmadi — saqlanmaydi; almashtirishda eski rasm qoladi (ready)", async () => {
    verdict.value = "reject";
    current.value = { attempts: 2, image_url: "https://cdn.example/old.jpg" };
    expect(await generateProfessionImage("n1", "admin", { force: true })).toEqual({ ok: false, error: "moderation" });
    expect(upload).not.toHaveBeenCalled();
    expect(updates.at(-1)).toMatchObject({ status: "ready", last_error: "moderation_reject" });
  });

  it("provayder ishlamayapti — urinish sanalmaydi, rasm bo'lmasa failed", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"error":{"code":"rate_limit_exceeded"}}', { status: 429 })));
    expect(await generateProfessionImage("n1", "u1")).toEqual({ ok: false, error: "provider_unavailable" });
    expect(updates.at(-1)).toMatchObject({ status: "failed", attempts: 0 });
  });

  it("fonda: provayder limiti (429) — qolgan kasblar shu safar urinilmaydi, xato emas ogohlantirish", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"error":{"code":"rate_limit_exceeded"}}', { status: 429 })));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const stats = await ensureProfessionImages(["n1", "n2", "n3"], 3);
    // (birinchi fetch — tayyor rasmlarni o'qish, PostgREST) — provayderga faqat bitta so'rov
    const providerCalls = vi.mocked(fetch).mock.calls.filter(([url]) => String(url).includes("/v1/images/generations"));
    expect(providerCalls).toHaveLength(1);
    expect(stats).toEqual({ generated: 0, failed: 1, skipped: 2 });
    expect(warn).toHaveBeenCalledWith("[profession-images] provider_unavailable", "provider_http_429_rate_limit_exceeded");
    expect(error).not.toHaveBeenCalled();
    warn.mockRestore();
    error.mockRestore();
  });

  it("kalit yo'q — not_configured, bazaga ham so'rov yo'q", async () => {
    env.value = {};
    expect(await generateProfessionImage("n1", "u1")).toEqual({ ok: false, error: "not_configured" });
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("barcha kasblarga rasm (backfillProfessionImages)", () => {
  const rows = [{ node_id: "n1" }, { node_id: "n2" }, { node_id: "n3" }];
  const claims = { value: [] as string[] };
  beforeEach(() => {
    vi.clearAllMocks();
    updates.length = 0;
    env.value = { OPENAI_API_KEY: "sk-test", SUPABASE_SERVICE_ROLE_KEY: "srv" };
    verdict.value = "allow";
    current.value = { attempts: 1, image_url: null };
    claims.value = [];
    rpc.mockImplementation(async (name: string) => {
      if (name === "profession_images_backfill_candidates") return { data: rows, error: null };
      return { data: claims.value.shift() ?? "ok", error: null };
    });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ data: [{ b64_json: Buffer.from("jpeg").toString("base64") }] }), { status: 200 })));
  });

  it("navbatdagi kasblar birma-bir: o'z navbat funksiyasi bilan, hammasi saqlanadi", async () => {
    expect(await backfillProfessionImages({ max: 3 })).toEqual({ generated: 3, failed: 0, skipped: 0, stop: null });
    expect(rpc.mock.calls[0]).toEqual(["profession_images_backfill_candidates", { p_limit: 3 }]);
    const claimCalls = rpc.mock.calls.filter(([n]) => n === "claim_profession_image_backfill");
    expect(claimCalls.map(([, a]) => a.p_node_id)).toEqual(["n1", "n2", "n3"]);
    expect(claimCalls[0]![1]).toMatchObject({ p_model: "gpt-image-2.6-flare" });
    expect(upload).toHaveBeenCalledTimes(3);
  });

  it("tayyor yoki band — o'tkazib yuboriladi; chegara yoki o'chirilgan — to'xtaydi", async () => {
    claims.value = ["exists", "daily_limit"];
    expect(await backfillProfessionImages()).toEqual({ generated: 0, failed: 0, skipped: 1, stop: "daily_limit" });
    claims.value = ["off"];
    expect(await backfillProfessionImages()).toMatchObject({ stop: "off", generated: 0 });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("provayder limiti (429) — shu chaqiruv to'xtaydi, keyingisida davom etadi", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"error":{"code":"rate_limit_exceeded"}}', { status: 429 })));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await backfillProfessionImages()).toEqual({ generated: 0, failed: 1, skipped: 0, stop: "provider_unavailable" });
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("vaqt tugasa — qolgani keyingi chaqiruvga", async () => {
    expect(await backfillProfessionImages({ budgetMs: -1 })).toEqual({ generated: 0, failed: 0, skipped: 0, stop: null });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("kalit yo'q — not_configured, bazaga so'rov yo'q", async () => {
    env.value = {};
    expect(await backfillProfessionImages()).toEqual({ generated: 0, failed: 0, skipped: 0, stop: "not_configured" });
    expect(rpc).not.toHaveBeenCalled();
  });
});
