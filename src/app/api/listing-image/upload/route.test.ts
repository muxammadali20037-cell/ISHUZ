import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/** POST /api/listing-image/upload — «O'z rasmingizni yuklash»: faqat kirgan, o'z saytimizdan, rasm turi va hajmi, chegara */
const session = vi.hoisted(() => ({ value: { userId: "u1", profile: { is_blocked: false } } as unknown }));
const upload = vi.hoisted(() => vi.fn());
const allowRate = vi.hoisted(() => vi.fn(async () => true));

vi.mock("server-only", () => ({}));
vi.mock("@/features/auth/session", () => ({ getSession: async () => session.value }));
vi.mock("@/lib/rate-limit", () => ({ allowRate }));
vi.mock("@/lib/env", () => ({ getServerEnv: () => ({ APP_URL: "https://ishuz.example" }) }));
vi.mock("@/features/listing-image/server", () => ({ uploadDraftImage: upload }));

const D = "22222222-2222-4222-8222-222222222222";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]);

async function send(fields: Record<string, string | Blob>, headers: Record<string, string> = { origin: "https://ishuz.example" }) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  const { POST } = await import("./route");
  const req = new Request("https://ishuz.example/api/listing-image/upload", { method: "POST", body: form, headers });
  return POST(new NextRequest(req));
}

describe("POST /api/listing-image/upload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.value = { userId: "u1", profile: { is_blocked: false } };
    upload.mockResolvedValue({ ok: true, url: "https://cdn.example/worker/x-own.jpg" });
  });

  it("muvaffaqiyat — qoralamaga, egasi nomidan, rasm baytlari bilan", async () => {
    const res = await send({ entity: "worker", draft: D, file: new Blob([JPEG], { type: "image/jpeg" }) });
    expect(await res.json()).toEqual({ ok: true, url: "https://cdn.example/worker/x-own.jpg" });
    expect(upload).toHaveBeenCalledWith("worker", D, "u1", expect.any(Buffer), "image/jpeg");
    expect(allowRate).toHaveBeenCalledWith(expect.stringMatching(/^listing-image-upload:user:u1$/), 20, 3600);
  });

  it("kirmagan — 401; bloklangan — 403", async () => {
    session.value = null;
    expect((await send({ entity: "worker", draft: D, file: new Blob([JPEG], { type: "image/jpeg" }) })).status).toBe(401);
    session.value = { userId: "u1", profile: { is_blocked: true } };
    expect((await send({ entity: "worker", draft: D, file: new Blob([JPEG], { type: "image/jpeg" }) })).status).toBe(403);
    expect(upload).not.toHaveBeenCalled();
  });

  it("boshqa saytdan — 403 (CSRF)", async () => {
    const res = await send({ entity: "worker", draft: D, file: new Blob([JPEG], { type: "image/jpeg" }) }, { origin: "https://evil.example" });
    expect(res.status).toBe(403);
    expect(upload).not.toHaveBeenCalled();
  });

  it("rasm emas — 415; noto'g'ri qoralama — 400; juda katta — 413", async () => {
    expect((await send({ entity: "worker", draft: D, file: new Blob(["<svg/>"], { type: "image/svg+xml" }) })).status).toBe(415);
    expect((await send({ entity: "worker", draft: "x", file: new Blob([JPEG], { type: "image/jpeg" }) })).status).toBe(400);
    expect((await send({ entity: "company", draft: D, file: new Blob([JPEG], { type: "image/jpeg" }) })).status).toBe(400);
    expect((await send({ entity: "worker", draft: D, file: new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: "image/jpeg" }) })).status).toBe(413);
    expect(upload).not.toHaveBeenCalled();
  });

  it("chegara — 429, yuklanmaydi", async () => {
    allowRate.mockResolvedValueOnce(false);
    expect((await send({ entity: "worker", draft: D, file: new Blob([JPEG], { type: "image/jpeg" }) })).status).toBe(429);
    expect(upload).not.toHaveBeenCalled();
  });
});
