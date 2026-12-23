import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const env: Record<string, string | undefined> = { OPENAI_API_KEY: "sk-test" };
vi.mock("@/lib/env", () => ({ getServerEnv: () => env }));
vi.mock("./usage", () => ({ logAiUsage: vi.fn(async () => undefined) }));

const { cleanTranscript, geminiAudioMime, transcribeAudio } = await import("./transcribe");

/** «Ovoz bilan aytish» (2026-12-16): OpenAI gpt-transcribe, 3 til ishorasi, o'zbekcha apostroflar saytdagidek */
afterEach(() => {
  vi.unstubAllGlobals();
  env.OPENAI_API_KEY = "sk-test";
  env.GEMINI_API_KEY = undefined;
});

const audio = () => new Blob([new Uint8Array(2000)], { type: "audio/webm" });
const ok = (text: string) => new Response(JSON.stringify({ text, languages: [{ code: "uz" }] }), { status: 200 });

describe("transcribe", () => {
  it("o‘ g‘ ʻ ʼ ’ — oddiy apostrof; bo'shliqlar yig'iladi", () => {
    expect(cleanTranscript("  Chilonzorda   o‘qituvchi kerak, Farg‘ona ʻ ʼ  ")).toBe("Chilonzorda o'qituvchi kerak, Farg'ona ' '");
    expect(cleanTranscript("a".repeat(900))).toHaveLength(500);
  });

  it("gpt-transcribe: fayl, kontekst — tanlangan tilga mos (kirill o'zbekcha uchun kirill), kalit so'zlar; til ishorasi yo'q ('uz' rad etiladi)", async () => {
    const fetchMock = vi.fn(async () => ok("Toshkentda haydovchi kerak"));
    vi.stubGlobal("fetch", fetchMock);
    const res = await transcribeAudio(audio(), "voice.webm", "oz");
    expect(res).toEqual({ ok: true, text: "Toshkentda haydovchi kerak", language: "uz" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, { body: FormData; headers: Record<string, string> }];
    expect(url).toBe("https://api.openai.com/v1/audio/transcriptions");
    expect(init.headers.authorization).toBe("Bearer sk-test");
    expect(init.body.get("model")).toBe("gpt-transcribe");
    expect(init.body.getAll("languages[]")).toEqual([]);
    expect(init.body.getAll("keywords[]")).toContain("Chilonzor");
    expect(String(init.body.get("prompt"))).toContain("кирилл");
    expect((init.body.get("file") as File).name).toBe("voice.webm");
  });

  it("ishoralar qabul qilinmasa (400) — ularsiz bir marta; bo'sh matn — «empty»; tarmoq xatosi — «failed»", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response("{}", { status: 400 })).mockResolvedValueOnce(ok("Ищу работу водителем"));
    vi.stubGlobal("fetch", fetchMock);
    expect(await transcribeAudio(audio(), "voice.webm", "ru")).toMatchObject({ ok: true, text: "Ищу работу водителем" });
    expect((fetchMock.mock.calls[1] as unknown as [string, { body: FormData }])[1].body.getAll("keywords[]")).toEqual([]);

    vi.stubGlobal("fetch", vi.fn(async () => ok("   ")));
    expect(await transcribeAudio(audio(), "voice.webm", "uz")).toEqual({ ok: false, error: "empty" });
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("network"))));
    expect(await transcribeAudio(audio(), "voice.webm", "uz")).toEqual({ ok: false, error: "failed" });
  });

  it("OpenAI ishlamasa (prod 2026-12-22: kalit muddati tugagan, 401) — Gemini zaxira; bo'sh gap zaxiraga yuborilmaydi", async () => {
    env.GEMINI_API_KEY = "g-key";
    const gem = (text: string) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "Your API key has expired." } }), { status: 401 }))
      .mockResolvedValueOnce(gem("«Chilonzorda oshpaz kerak»"));
    vi.stubGlobal("fetch", fetchMock);
    expect(await transcribeAudio(audio(), "voice.webm", "uz")).toEqual({ ok: true, text: "Chilonzorda oshpaz kerak", language: null });
    const [url, init] = fetchMock.mock.calls[1] as unknown as [string, { body: string; headers: Record<string, string> }];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent");
    expect(init.headers["x-goog-api-key"]).toBe("g-key");
    const body = JSON.parse(init.body) as { contents: { parts: { inlineData?: { mimeType: string; data: string } }[] }[]; systemInstruction: { parts: { text: string }[] } };
    expect(body.contents[0]!.parts[0]!.inlineData).toEqual({ mimeType: "audio/webm", data: Buffer.from(new Uint8Array(2000)).toString("base64") });
    expect(body.systemInstruction.parts[0]!.text).toContain("lotin");

    // bo'sh gap — Gemini'ga yuborilmaydi
    const emptyMock = vi.fn(async () => ok("  "));
    vi.stubGlobal("fetch", emptyMock);
    expect(await transcribeAudio(audio(), "voice.webm", "uz")).toEqual({ ok: false, error: "empty" });
    expect(emptyMock).toHaveBeenCalledTimes(1);

    // ikkalasi ham ishlamasa — «failed»
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 })));
    expect(await transcribeAudio(audio(), "voice.webm", "uz")).toEqual({ ok: false, error: "failed" });
  });

  it("faqat Gemini kaliti bo'lsa — to'g'ridan-to'g'ri Gemini; hech qaysi kalit yo'q — «not_configured»; m4a nomi", async () => {
    env.OPENAI_API_KEY = undefined;
    env.GEMINI_API_KEY = "g-key";
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Ищу работу" }] } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await transcribeAudio(new Blob([new Uint8Array(10)], { type: "audio/x-m4a" }), "voice.m4a", "ru")).toMatchObject({ ok: true, text: "Ищу работу" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String((fetchMock.mock.calls[0] as unknown as [string])[0])).toContain("generativelanguage");
    expect(geminiAudioMime("audio/webm;codecs=opus")).toBe("audio/webm");
    expect(geminiAudioMime("audio/x-m4a")).toBe("audio/mp4");

    env.GEMINI_API_KEY = undefined;
    expect(await transcribeAudio(audio(), "voice.webm", "uz")).toEqual({ ok: false, error: "not_configured" });
  });
});
