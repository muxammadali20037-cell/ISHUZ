import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ getServerEnv: () => ({ OPENAI_API_KEY: "sk-test" }) }));
vi.mock("./usage", () => ({ logAiUsage: vi.fn(async () => undefined) }));

const { cleanTranscript, transcribeAudio } = await import("./transcribe");

/** «Ovoz bilan aytish» (2026-12-16): OpenAI gpt-transcribe, 3 til ishorasi, o'zbekcha apostroflar saytdagidek */
afterEach(() => vi.unstubAllGlobals());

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
});
