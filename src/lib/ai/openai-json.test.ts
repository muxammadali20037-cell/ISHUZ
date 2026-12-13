import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("server-only", () => ({}));
const env: Record<string, string | undefined> = { OPENAI_API_KEY: "sk-test" };
vi.mock("@/lib/env", () => ({ getServerEnv: () => env }));
const logAiUsage = vi.fn();
vi.mock("./usage", () => ({ logAiUsage }));

const { openAiJson, OpenAiError, readResponsesOutput, openAiTextConfigured, OPENAI_TEXT_DEFAULT_MODEL, OPENAI_FAST_DEFAULT_MODEL } = await import("./openai-json");

const schema = z.object({ decision: z.enum(["allow", "review", "reject"]), note: z.string().optional() });
const reply = (text: string, extra: Record<string, unknown> = {}) =>
  new Response(JSON.stringify({ status: "completed", output: [{ type: "message", content: [{ type: "output_text", text }] }], usage: { input_tokens: 10, output_tokens: 5 }, ...extra }), { status: 200 });

afterEach(() => {
  vi.unstubAllGlobals();
  logAiUsage.mockReset();
  delete env.OPENAI_TEXT_MODEL;
  delete env.OPENAI_TEXT_ENABLED;
});

describe("openAiJson — Claude ishlamasa zaxira (Responses API)", () => {
  it("kalit bor — yoqilgan; OPENAI_TEXT_ENABLED=0 — o'chiq (kalit faqat rasm uchun)", () => {
    expect(openAiTextConfigured()).toBe(true);
    env.OPENAI_TEXT_ENABLED = "0";
    expect(openAiTextConfigured()).toBe(false);
  });

  it("so'rov: model, ko'rsatma, rasm (data URL), JSON sxema; javob zod bilan tekshiriladi va jurnalga yoziladi", async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply('{"decision":"allow"}'));
    vi.stubGlobal("fetch", fetchMock);
    const out = await openAiJson(schema, "tizim", "matn", { feature: "moderation_image", images: [{ mimeType: "image/jpeg", data: "QUJD" }] });
    expect(out).toEqual({ decision: "allow" });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(init.headers.authorization).toBe("Bearer sk-test");
    const body = JSON.parse(init.body);
    expect(body.model).toBe(OPENAI_TEXT_DEFAULT_MODEL);
    expect(body.instructions).toBe("tizim");
    expect(body.input[0].content).toEqual([
      { type: "input_image", image_url: "data:image/jpeg;base64,QUJD" },
      { type: "input_text", text: "matn" },
    ]);
    expect(body.text.format).toMatchObject({ type: "json_schema", name: "result", strict: false });
    expect(body.text.format.schema.properties.decision.enum).toEqual(["allow", "review", "reject"]);
    expect(body.text.format.schema.$schema).toBeUndefined();
    expect(body.store).toBe(false);
    expect(logAiUsage).toHaveBeenCalledWith(expect.objectContaining({ feature: "moderation_image", provider: "openai", ok: true, inputTokens: 10, outputTokens: 5, images: 1 }));
  });

  it("tezkor vazifa — arzon model; Vercel'dagi model nomi ustun", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => reply('{"decision":"review"}'));
    vi.stubGlobal("fetch", fetchMock);
    await openAiJson(schema, "s", "u", { fast: true });
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body).model).toBe(OPENAI_FAST_DEFAULT_MODEL);
    env.OPENAI_TEXT_MODEL = "gpt-6.1-terra";
    await openAiJson(schema, "s", "u");
    expect(JSON.parse(fetchMock.mock.calls[1]![1].body).model).toBe("gpt-6.1-terra");
  });

  it("sxemaga mos emas, JSON emas yoki rad etildi — null (natija qabul qilinmaydi)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(reply('{"decision":"maybe"}')).mockResolvedValueOnce(reply("salom")));
    await expect(openAiJson(schema, "s", "u")).resolves.toBeNull();
    await expect(openAiJson(schema, "s", "u")).resolves.toBeNull();
    const refused = new Response(JSON.stringify({ output: [{ type: "message", content: [{ type: "refusal", refusal: "no" }] }] }), { status: 200 });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(refused));
    await expect(openAiJson(schema, "s", "u")).resolves.toBeNull();
    expect(logAiUsage).toHaveBeenLastCalledWith(expect.objectContaining({ ok: false, error: "refusal" }));
  });

  it("HTTP xato — OpenAiError holati bilan (kalit matni jurnalga tushmaydi)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { message: "You exceeded your current quota" } }), { status: 429 })));
    const err = await openAiJson(schema, "s", "u").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(OpenAiError);
    expect((err as InstanceType<typeof OpenAiError>).status).toBe(429);
    expect(logAiUsage).toHaveBeenCalledWith(expect.objectContaining({ ok: false, error: "openai_http_429: You exceeded your current quota" }));
    expect(JSON.stringify(logAiUsage.mock.calls)).not.toContain("sk-test");
  });

  it("javob matni bir nechta bo'lakda bo'lsa — qo'shib o'qiladi; boshqa turdagi chiqishlar (reasoning) e'tiborsiz", () => {
    expect(
      readResponsesOutput({
        output: [
          { type: "reasoning", content: [] },
          { type: "message", content: [{ type: "output_text", text: '{"a":' }, { type: "output_text", text: "1}" }] },
        ],
      }),
    ).toEqual({ text: '{"a":1}', refusal: false });
  });
});
