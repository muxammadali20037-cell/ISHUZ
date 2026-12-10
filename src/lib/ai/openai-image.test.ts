import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ getServerEnv: () => ({ OPENAI_API_KEY: "sk-test", SUPABASE_SERVICE_ROLE_KEY: "srv" }) }));

const { isModelUnavailable, isProviderOutage, openAiImage, openAiImageConfig, providerErrorCode } = await import("./openai-image");

/**
 * 2026-12-10: OpenAI gpt-image-1.5 ni 2026-12-01 da yopdi — har so'rov 400 invalid_value (param: model), 28 ta ishchi
 * e'loni rasmsiz qoldi. Yangi standart model, yopilgan model uchun zaxira va urinish sanalmasligi.
 */
const RETIRED = JSON.stringify({ error: { message: "Invalid value: 'gpt…1.5'.", type: "invalid_request_error", param: "model", code: "invalid_value" } });
const OK = () => new Response(JSON.stringify({ data: [{ b64_json: Buffer.from("jpeg").toString("base64") }] }), { status: 200 });

afterEach(() => vi.unstubAllGlobals());

describe("openai-image: model", () => {
  it("standart model — gpt-image-2.6-flare (1.5 yopilgan)", () => {
    expect(openAiImageConfig()).toMatchObject({ model: "gpt-image-2.6-flare", quality: "medium" });
  });

  it("xato kodi: model yopilgani bilinadi; boshqa xatolar avvalgidek", () => {
    expect(providerErrorCode(400, RETIRED)).toBe("provider_http_400_invalid_value_model");
    expect(providerErrorCode(400, JSON.stringify({ error: { code: "invalid_value", param: "size" } }))).toBe("provider_http_400_invalid_value");
    expect(providerErrorCode(400, '{"error":{"code":"billing_hard_limit_reached"}}')).toBe("provider_http_400_billing_hard_limit_reached");
    expect(providerErrorCode(404, JSON.stringify({ error: { code: "model_not_found" } }))).toBe("provider_http_404_model_not_found");
    expect(providerErrorCode(500, "<html>oops</html>")).toBe("provider_http_500");
    expect(providerErrorCode(400, '{"error":{"code":"x\\"; drop"}}')).toBe("provider_http_400_xdrop");
  });

  it("model yopilgan — provayder xatosi (foydalanuvchi urinishi sanalmaydi)", () => {
    for (const m of ["provider_http_400_invalid_value_model", "provider_http_404_model_not_found", "provider_http_410"]) {
      expect(isModelUnavailable(m), m).toBe(true);
      expect(isProviderOutage(m), m).toBe(true);
    }
    for (const m of ["provider_http_400_invalid_value", "provider_http_400_invalid_prompt", "provider_http_400_moderation_blocked"]) expect(isModelUnavailable(m), m).toBe(false);
  });

  it("standart model yopilgan bo'lsa — zaxira model bilan bir marta, natija qaytadi", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(RETIRED, { status: 400 })).mockResolvedValueOnce(OK());
    vi.stubGlobal("fetch", fetchMock);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const img = await openAiImage(openAiImageConfig()!, "a cook");
    expect(img.mime).toBe("image/jpeg");
    const models = fetchMock.mock.calls.map((c) => JSON.parse(String((c[1] as RequestInit).body)).model);
    expect(models).toEqual(["gpt-image-2.6-flare", "gpt-image-2.5-flare"]);
    expect(warn).toHaveBeenCalledWith("[openai-image] model_unavailable", "gpt-image-2.6-flare", "provider_http_400_invalid_value_model");
    warn.mockRestore();
  });

  it("ikkalasi ham yopilgan — xato qaytadi (cheksiz urinish yo'q); boshqa xatoda zaxira chaqirilmaydi", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => new Response(RETIRED, { status: 400 })));
    await expect(openAiImage(openAiImageConfig()!, "a cook")).rejects.toThrow("provider_http_400_invalid_value_model");
    expect(fetch).toHaveBeenCalledTimes(2);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { code: "moderation_blocked" } }), { status: 400 })));
    await expect(openAiImage(openAiImageConfig()!, "a cook")).rejects.toThrow("provider_http_400_moderation_blocked");
    expect(fetch).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
