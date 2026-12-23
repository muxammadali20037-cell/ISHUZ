import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const env: Record<string, string | undefined> = {
  ESKIZ_EMAIL: "me@firm.uz",
  ESKIZ_PASSWORD: "pw",
};
vi.mock("@/lib/env", () => ({ getServerEnv: () => env }));

const { eskizConfigured, resetEskizTokenForTests, sendSms } =
  await import("./eskiz");

const login = () =>
  new Response(JSON.stringify({ data: { token: "tok-1" } }), { status: 200 });
const sent = (id = 77) =>
  new Response(
    JSON.stringify({
      id,
      message: "Waiting for SMS provider",
      status: "waiting",
    }),
    { status: 200 },
  );

afterEach(() => {
  vi.unstubAllGlobals();
  resetEskizTokenForTests();
  env.ESKIZ_EMAIL = "me@firm.uz";
  env.ESKIZ_PASSWORD = "pw";
  env.ESKIZ_FROM = undefined;
});

describe("Eskiz SMS (ega, 2026-12-23: telefonga SMS kelsin)", () => {
  it("kirib token oladi, keyin yuboradi: raqam «998…», jo'natuvchi standart 4546; token qayta ishlatiladi", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(login())
      .mockResolvedValueOnce(sent())
      .mockResolvedValueOnce(sent(78));
    vi.stubGlobal("fetch", fetchMock);
    expect(await sendSms("+998901234567", "kod 123456")).toEqual({
      ok: true,
      id: "77",
    });
    const [loginUrl, loginInit] = fetchMock.mock.calls[0] as unknown as [
      string,
      { body: FormData },
    ];
    expect(loginUrl).toBe("https://notify.eskiz.uz/api/auth/login");
    expect(loginInit.body.get("email")).toBe("me@firm.uz");
    const [sendUrl, sendInit] = fetchMock.mock.calls[1] as unknown as [
      string,
      { body: FormData; headers: Record<string, string> },
    ];
    expect(sendUrl).toBe("https://notify.eskiz.uz/api/message/sms/send");
    expect(sendInit.headers.authorization).toBe("Bearer tok-1");
    expect(sendInit.body.get("mobile_phone")).toBe("998901234567");
    expect(sendInit.body.get("message")).toBe("kod 123456");
    expect(sendInit.body.get("from")).toBe("4546");
    // ikkinchi SMS — qayta kirmasdan
    expect(await sendSms("+998901234567", "kod 654321")).toEqual({
      ok: true,
      id: "78",
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("token eskirgan (401) — bir marta qayta kiradi; Eskiz rad etsa (shablon tasdiqlanmagan) — sababi bilan", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(login())
      .mockResolvedValueOnce(new Response("{}", { status: 401 }))
      .mockResolvedValueOnce(login())
      .mockResolvedValueOnce(sent());
    vi.stubGlobal("fetch", fetchMock);
    expect(await sendSms("+998901234567", "x")).toEqual({ ok: true, id: "77" });
    expect(fetchMock).toHaveBeenCalledTimes(4);

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              message: "Этот смс текст еще не прошел модерацию",
            }),
            { status: 400 },
          ),
      ),
    );
    expect(await sendSms("+998901234567", "x")).toEqual({
      ok: false,
      error: "rejected",
      detail: "http_400: Этот смс текст еще не прошел модерацию",
    });
  });

  it("noto'g'ri parol — auth_failed; tarmoq xatosi — network; sozlanmagan — not_configured", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 401 })),
    );
    expect(await sendSms("+998901234567", "x")).toEqual({
      ok: false,
      error: "auth_failed",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new Error("ECONNRESET"))),
    );
    expect(await sendSms("+998901234567", "x")).toMatchObject({
      ok: false,
      error: "network",
    });
    env.ESKIZ_PASSWORD = undefined;
    expect(eskizConfigured()).toBe(false);
    expect(await sendSms("+998901234567", "x")).toEqual({
      ok: false,
      error: "not_configured",
    });
  });
});
