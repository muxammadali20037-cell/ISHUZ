import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ getServerEnv: () => ({ OPENAI_API_KEY: "sk-test" }) }));
vi.mock("./usage", () => ({ logAiUsage: vi.fn(async () => undefined) }));

const { createLiveCall, liveSession } = await import("./live-transcribe");

/** Jonli «Ovoz bilan aytish» (2026-12-16): SDP — bizning server orqali, kalit brauzerga berilmaydi */
afterEach(() => vi.unstubAllGlobals());

describe("live-transcribe", () => {
  it("sessiya: gpt-live-transcribe, kontekst, kalit so'zlar, kechikish — low; til ishorasi yo'q ('uz' rad etiladi, 2026-12-17)", () => {
    const s = liveSession("uz");
    expect(s.type).toBe("transcription");
    expect(s.audio.input.transcription).toMatchObject({ model: "gpt-live-transcribe", delay: "low" });
    expect(s.audio.input.transcription).not.toHaveProperty("languages");
    expect(s.audio.input.transcription.prompt).toContain("Ish topdim");
    expect(s.audio.input.transcription.keywords).toContain("Chilonzor");
    // kalit so'zlar — bir qatorli, <> siz (aks holda sessiya rad etiladi)
    for (const k of s.audio.input.transcription.keywords) expect(k).not.toMatch(/[<>\r\n]/);
  });

  it("qo'ng'iroq: sdp + session (FormData), xavfsizlik identifikatori; javob SDP va Location'dagi qo'ng'iroq raqami", async () => {
    const fetchMock = vi.fn(async () => new Response("v=0\r\nanswer", { status: 201, headers: { location: "/v1/realtime/calls/rtc_123" } }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await createLiveCall("v=0\r\noffer", "ru", "hash1");
    expect(res).toEqual({ ok: true, answer: "v=0\r\nanswer", callId: "rtc_123" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, { body: FormData; headers: Record<string, string> }];
    expect(url).toBe("https://api.openai.com/v1/realtime/calls");
    expect(init.headers.authorization).toBe("Bearer sk-test");
    expect(init.headers["OpenAI-Safety-Identifier"]).toBe("hash1");
    expect(init.body.get("sdp")).toBe("v=0\r\noffer");
    expect(JSON.parse(String(init.body.get("session")))).toMatchObject({ type: "transcription", audio: { input: { transcription: { model: "gpt-live-transcribe" } } } });
  });

  it("rad etilsa — xato va qisqa tafsilot (jurnal uchun); SDP bo'lmagan javob — xato", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"error":{"message":"bad session"}}', { status: 400 })));
    expect(await createLiveCall("v=0", "uz", "h")).toMatchObject({ ok: false, error: "failed", status: 400, detail: expect.stringContaining("bad session") });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>", { status: 200 })));
    expect(await createLiveCall("v=0", "uz", "h")).toMatchObject({ ok: false, error: "failed" });
  });
});
