import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const track = vi.fn();
vi.mock("./client", () => ({ track: (...a: unknown[]) => track(...a) }));
const { captureLanding } = await import("./landing");

/** Brauzer muhitining minimal nusxasi: location, referrer, cookie, sessionStorage */
function browser(url: string, referrer = "", session: Record<string, string> = {}) {
  const u = new URL(url);
  const jar = new Map<string, string>();
  const store = new Map(Object.entries(session));
  const doc = {
    referrer,
    get cookie() {
      return [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
    },
    set cookie(line: string) {
      const [pair] = line.split("; ");
      const i = pair!.indexOf("=");
      jar.set(pair!.slice(0, i), pair!.slice(i + 1));
    },
  };
  const win = {
    location: { pathname: u.pathname, search: u.search, hash: u.hash, hostname: u.hostname, protocol: u.protocol },
    sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
  };
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", doc);
  return {
    jar,
    store,
    go(next: string, ref = "") {
      const n = new URL(next);
      Object.assign(win.location, { pathname: n.pathname, search: n.search, hash: n.hash });
      doc.referrer = ref;
    },
  };
}

beforeEach(() => track.mockClear());
afterEach(() => vi.unstubAllGlobals());

describe("captureLanding", () => {
  it("utm havola: cookie yoziladi, landing bir marta (qayta yuklashda takrorlanmaydi)", () => {
    const b = browser("https://ishtopdim.uz/jobs/sotuvchi-1?utm_source=telegram&utm_medium=guruh&utm_campaign=ish_toshkent");
    captureLanding();
    expect(track).toHaveBeenCalledWith("landing", { src: "telegram", med: "guruh", cmp: "ish_toshkent", path: "/jobs" });
    expect(decodeURIComponent(b.jar.get("ib_src")!)).toBe("telegram|guruh|ish_toshkent");
    captureLanding();
    expect(track).toHaveBeenCalledTimes(1);
  });

  it("to'g'ridan-to'g'ri kirish avvalgi tashqi manbani o'chirmaydi, sessiyada bir marta yoziladi", () => {
    const b = browser("https://ishtopdim.uz/", "");
    b.jar.set("ib_src", encodeURIComponent("instagram|bio|"));
    captureLanding();
    expect(track).toHaveBeenCalledWith("landing", { src: "direct", path: "/" });
    expect(decodeURIComponent(b.jar.get("ib_src")!)).toBe("instagram|bio|");
    b.go("https://ishtopdim.uz/jobs");
    captureLanding();
    expect(track).toHaveBeenCalledTimes(1);
  });

  it("sessiya ichida yangi kampaniya havolasi — yana bir landing va cookie yangilanadi", () => {
    const b = browser("https://ishtopdim.uz/", "https://www.google.com/");
    captureLanding();
    b.go("https://ishtopdim.uz/?utm_source=tiktok&utm_medium=bio");
    captureLanding();
    expect(track.mock.calls.map((c) => (c[1] as { src: string }).src)).toEqual(["google", "tiktok"]);
    expect(decodeURIComponent(b.jar.get("ib_src")!)).toBe("tiktok|bio|");
  });

  it("Telegram Mini App: hash olib tashlangan bo'lsa ham SDK saqlagan parametrlardan aniqlanadi", () => {
    browser("https://ishtopdim.uz/", "", { __telegram__initParams: JSON.stringify({ tgWebAppData: "query_id=1", tgWebAppStartParam: "j_oshpaz-x1" }) });
    captureLanding();
    expect(track).toHaveBeenCalledWith("landing", { src: "telegram", med: "mini_app", cmp: "j_oshpaz-x1", path: "/" });
  });

  it("admin panelda ishlamaydi; ichki o'tish (o'z saytidan referrer) — to'g'ridan-to'g'ri", () => {
    browser("https://ishtopdim.uz/admin/analytics?utm_source=x");
    captureLanding();
    expect(track).not.toHaveBeenCalled();
    browser("https://ishtopdim.uz/jobs", "https://ishtopdim.uz/");
    captureLanding();
    expect(track).toHaveBeenCalledWith("landing", { src: "direct", path: "/jobs" });
  });
});
