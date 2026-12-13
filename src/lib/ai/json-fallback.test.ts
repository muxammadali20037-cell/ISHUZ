import { afterEach, describe, expect, it, vi } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

// Claude ishlamasa (kalit o'chgan, 2026-12-12) — OpenAI'ga o'tiladi; noto'g'ri javob esa boshqa modelda qayta so'ralmaydi
vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ getServerEnv: () => ({ ANTHROPIC_API_KEY: "a", OPENAI_API_KEY: "o" }) }));
vi.mock("./gemini", () => ({ geminiJson: vi.fn(), AiBusyError: class extends Error {} }));
const parse = vi.fn();
vi.mock("./client", () => ({ AI_MODEL: "claude-test", AI_FAST_MODEL: "claude-fast", getAiClient: () => ({ beta: { messages: { parse } } }) }));
vi.mock("./usage", () => ({ logAiUsage: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ hitRate: vi.fn().mockResolvedValue({ ok: true, count: 1 }) }));
vi.mock("@/lib/security/events", () => ({ logSecurityEvent: vi.fn() }));
const openAiJson = vi.fn();
vi.mock("./openai-json", () => ({ openAiJson, openAiTextConfigured: () => true, OpenAiError: class extends Error {} }));

const { aiJson, AiInvalidOutputError, aiProviderConfigured, resetClaudeCircuit } = await import("./json");

const schema = z.object({ ok: z.boolean() });
const invalidKey = () => new Anthropic.AuthenticationError(401, { type: "error" }, "invalid x-api-key", new Headers());

afterEach(() => {
  parse.mockReset();
  openAiJson.mockReset();
  resetClaudeCircuit();
});

describe("aiJson: Claude → OpenAI zaxira", () => {
  it("OpenAI kaliti bo'lsa AI sozlangan hisoblanadi", () => {
    expect(aiProviderConfigured()).toBe(true);
  });

  it("Claude ishlasa — OpenAI chaqirilmaydi", async () => {
    parse.mockResolvedValue({ stop_reason: "end_turn", parsed_output: { ok: true }, usage: { input_tokens: 1, output_tokens: 1 } });
    await expect(aiJson(schema, "s", "u", { feature: "moderation_text" })).resolves.toEqual({ ok: true });
    expect(openAiJson).not.toHaveBeenCalled();
  });

  it("Claude kaliti noto'g'ri (401) — OpenAI javobi; keyingi so'rovlarda Claude 10 daqiqa chaqirilmaydi", async () => {
    parse.mockRejectedValue(invalidKey());
    openAiJson.mockResolvedValue({ ok: true });
    await expect(aiJson(schema, "s", "u", { feature: "moderation_text" })).resolves.toEqual({ ok: true });
    await expect(aiJson(schema, "s", "u", { feature: "moderation_text" })).resolves.toEqual({ ok: true });
    expect(parse).toHaveBeenCalledTimes(1);
    expect(openAiJson).toHaveBeenCalledTimes(2);
    expect(openAiJson.mock.calls[0]![3]).toMatchObject({ feature: "moderation_text" });
  });

  it("Claude tarmoq/vaqt xatosi — OpenAI'ga o'tiladi, lekin Claude o'chirilmaydi (keyingi safar yana sinaladi)", async () => {
    parse.mockRejectedValueOnce(new Error("Request timed out.")).mockResolvedValueOnce({ stop_reason: "end_turn", parsed_output: { ok: false }, usage: { input_tokens: 1, output_tokens: 1 } });
    openAiJson.mockResolvedValue({ ok: true });
    await expect(aiJson(schema, "s", "u")).resolves.toEqual({ ok: true });
    await expect(aiJson(schema, "s", "u")).resolves.toEqual({ ok: false });
    expect(parse).toHaveBeenCalledTimes(2);
  });

  it("Claude noto'g'ri javob bersa — OpenAI'da qayta so'ralmaydi (natija qabul qilinmaydi)", async () => {
    parse.mockResolvedValue({ stop_reason: "refusal", parsed_output: null, usage: { input_tokens: 1, output_tokens: 1 } });
    await expect(aiJson(schema, "s", "u")).rejects.toBeInstanceOf(AiInvalidOutputError);
    expect(openAiJson).not.toHaveBeenCalled();
  });

  it("OpenAI ham sxemaga mos javob bermasa — AiInvalidOutputError", async () => {
    parse.mockRejectedValue(invalidKey());
    openAiJson.mockResolvedValue(null);
    await expect(aiJson(schema, "s", "u")).rejects.toBeInstanceOf(AiInvalidOutputError);
  });
});
