import { createVerify, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { classifyChanges, indexNowRequest, jwtIssuer, parseFederated, parseServiceAccount, serviceAccountJwt, validIndexNowKey, type VacancyRow } from "./core";

const base = "https://ishtopdim.uz/";
const now = new Date("2026-12-01T06:00:00Z");
const row = (slug: string | null, status: string, updated_at: string, expires_at: string | null = "2026-12-10T00:00:00Z"): VacancyRow => ({ slug, status, updated_at, expires_at });

describe("classifyChanges", () => {
  it("faol — URL_UPDATED; yopilgan/muddati o'tgan — URL_DELETED; qoralama va tekshiruvdagi — yo'q; keyingi nuqta — eng so'nggi o'zgarish", () => {
    const { changes, until } = classifyChanges(
      [
        row("kassir-1", "active", "2026-12-01T05:00:00Z"),
        row("oshpaz-2", "closed", "2026-12-01T05:10:00Z"),
        row("haydovchi-3", "active", "2026-12-01T05:20:00Z", "2026-11-30T00:00:00Z"),
        row("qoralama-4", "draft", "2026-12-01T05:30:00Z"),
        row("tekshiruv-5", "pending_review", "2026-12-01T05:40:00Z"),
        row(null, "active", "2026-12-01T05:50:00Z"),
      ],
      { since: "2026-12-01T04:00:00Z", base, now },
    );
    expect(changes).toEqual([
      { url: "https://ishtopdim.uz/jobs/kassir-1", type: "URL_UPDATED" },
      { url: "https://ishtopdim.uz/jobs/oshpaz-2", type: "URL_DELETED" },
      { url: "https://ishtopdim.uz/jobs/haydovchi-3", type: "URL_DELETED" },
    ]);
    expect(until).toBe("2026-12-01T05:50:00Z");
  });

  it("birinchi yugurish: faqat faollar (eski yopilganlar bildirilmaydi); o'zgarish yo'q — nuqta joyida", () => {
    const first = classifyChanges([row("a", "active", "2026-11-20T00:00:00Z"), row("b", "expired", "2026-11-21T00:00:00Z")], { since: null, base, now });
    expect(first.changes).toEqual([{ url: "https://ishtopdim.uz/jobs/a", type: "URL_UPDATED" }]);
    expect(first.until).toBe("2026-11-21T00:00:00Z");
    expect(classifyChanges([], { since: "2026-12-01T04:00:00Z", base, now }).until).toBe("2026-12-01T04:00:00Z");
    expect(classifyChanges([], { since: null, base, now }).until).toBe(now.toISOString());
  });

  it("bir manzil ikki marta kelsa — oxirgi holati", () => {
    const { changes } = classifyChanges([row("x", "active", "2026-12-01T05:00:00Z"), row("x", "closed", "2026-12-01T05:05:00Z")], { since: "2026-12-01T04:00:00Z", base, now });
    expect(changes).toEqual([{ url: "https://ishtopdim.uz/jobs/x", type: "URL_DELETED" }]);
  });
});

describe("IndexNow", () => {
  it("so'rov: host, kalit, kalit fayli manzili va ro'yxat", () => {
    const req = indexNowRequest(base, "abcd1234abcd1234", ["https://ishtopdim.uz/jobs/a"]);
    expect(req.url).toBe("https://yandex.com/indexnow");
    expect(JSON.parse(String(req.init.body))).toEqual({ host: "ishtopdim.uz", key: "abcd1234abcd1234", keyLocation: "https://ishtopdim.uz/indexnow-key.txt", urlList: ["https://ishtopdim.uz/jobs/a"] });
  });
  it("kalit: 8–128 harf/raqam/«-»", () => {
    expect(validIndexNowKey("abcd1234")).toBe(true);
    expect(validIndexNowKey("short")).toBe(false);
    expect(validIndexNowKey("bad key with spaces")).toBe(false);
    expect(validIndexNowKey(undefined)).toBe(false);
  });
});

describe("Google xizmat hisobi", () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

  it("JSON'dan o'qiladi; buzuq yoki kalitsiz — null", () => {
    expect(parseServiceAccount(JSON.stringify({ client_email: "ping@ish-topdim.iam.gserviceaccount.com", private_key: pem, project_id: "x" }))).toEqual({ client_email: "ping@ish-topdim.iam.gserviceaccount.com", private_key: pem });
    expect(parseServiceAccount("{not json")).toBeNull();
    expect(parseServiceAccount(JSON.stringify({ client_email: "a@b" }))).toBeNull();
    expect(parseServiceAccount(undefined)).toBeNull();
  });

  it("JWT: RS256, indexing doirasi, 1 soat, imzo ochiq kalit bilan tekshiriladi", () => {
    const jwt = serviceAccountJwt({ client_email: "ping@ish-topdim.iam.gserviceaccount.com", private_key: pem }, 1_800_000_000);
    const [h, c, sig] = jwt.split(".");
    expect(JSON.parse(Buffer.from(h!, "base64url").toString())).toEqual({ alg: "RS256", typ: "JWT" });
    expect(JSON.parse(Buffer.from(c!, "base64url").toString())).toEqual({
      iss: "ping@ish-topdim.iam.gserviceaccount.com",
      scope: "https://www.googleapis.com/auth/indexing",
      aud: "https://oauth2.googleapis.com/token",
      iat: 1_800_000_000,
      exp: 1_800_003_600,
    });
    const v = createVerify("RSA-SHA256");
    v.update(`${h}.${c}`);
    expect(v.verify(publicKey, Buffer.from(sig!, "base64url"))).toBe(true);
  });
});

describe("kalitsiz Google (federatsiya)", () => {
  const AUD = "//iam.googleapis.com/projects/1050081624340/locations/global/workloadIdentityPools/vercel/providers/vercel";
  it("parseFederated: faqat to'g'ri provayder manzili va xizmat hisobi", () => {
    expect(parseFederated(AUD, "search-ping@ish-topdim.iam.gserviceaccount.com")).toEqual({ audience: AUD, serviceAccount: "search-ping@ish-topdim.iam.gserviceaccount.com" });
    expect(parseFederated(undefined, "search-ping@ish-topdim.iam.gserviceaccount.com")).toBeNull();
    expect(parseFederated("https://example.com", "search-ping@ish-topdim.iam.gserviceaccount.com")).toBeNull();
    expect(parseFederated(AUD, "ali@gmail.com")).toBeNull();
  });
  it("jwtIssuer: faqat iss; buzilgan token — null", () => {
    const t = `a.${Buffer.from(JSON.stringify({ iss: "https://oidc.vercel.com/ali-c56b", sub: "x" })).toString("base64url")}.b`;
    expect(jwtIssuer(t)).toBe("https://oidc.vercel.com/ali-c56b");
    expect(jwtIssuer("buzilgan")).toBeNull();
  });
});
