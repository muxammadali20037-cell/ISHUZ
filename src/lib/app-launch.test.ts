import { describe, expect, it } from "vitest";
import { appLaunchHtml, appLaunchTarget, isAppLaunchRequest } from "./app-launch";

/** Android ilova ochilishi: "/?app=android" — darhol yengil kadr, keyin "/" (ilova logotipi ekrani uzoq turmasin) */
describe("ilova ochilishi — tezkor birinchi kadr", () => {
  const p = (s: string) => new URLSearchParams(s);

  it("faqat ilovaning boshlang'ich manzili (GET /?app=android)", () => {
    expect(isAppLaunchRequest("GET", "/", p("app=android"))).toBe(true);
    expect(isAppLaunchRequest("GET", "/", p("app=android&utm_source=x"))).toBe(true);
    expect(isAppLaunchRequest("GET", "/", p(""))).toBe(false);
    expect(isAppLaunchRequest("GET", "/chat", p("app=android"))).toBe(false);
    expect(isAppLaunchRequest("POST", "/", p("app=android"))).toBe(false);
    expect(isAppLaunchRequest("GET", "/", p("app=ios"))).toBe(false);
  });

  it("keyingi manzil — app belgisisiz, boshqa parametrlar saqlanadi", () => {
    expect(appLaunchTarget(p("app=android"))).toBe("/");
    expect(appLaunchTarget(p("app=android&utm_source=meta&lang=ru"))).toBe("/?utm_source=meta&lang=ru");
  });

  it("sahifa o'zi o'tadi (replace — orqaga bilan qaytilmaydi), skriptsiz ham; manzil qochiriladi", () => {
    const html = appLaunchHtml("/?utm_source=meta&x=1");
    expect(html).toContain('var to="/?utm_source=meta&x=1"');
    expect(html).toContain("location.replace(to)");
    // o'tish — sahifa yuklanib, bir kadr chizilgach (ilova ekrani shunda yo'qoladi)
    expect(html).toMatch(/addEventListener\("load",function\(\)\{requestAnimationFrame/);
    expect(html).toContain('<meta http-equiv="refresh" content="0; url=/?utm_source=meta&amp;x=1">');
    expect(html).toContain("background:#f5f7fd");
    const evil = appLaunchHtml('/?q=</script><script>alert(1)</script>"');
    expect(evil).not.toContain("</script><script>alert");
    expect(evil).not.toMatch(/url=[^>]*"[^>]*alert/);
  });
});
