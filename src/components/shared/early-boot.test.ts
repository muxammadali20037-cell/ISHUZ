import { describe, expect, it } from "vitest";
import { EARLY_BOOT } from "./early-boot";

/**
 * <head> dagi skript har sahifada birinchi ishlaydi: sintaksis xatosi bo'lsa erta bosishlar va tezlik o'lchovi jimgina
 * yo'qoladi, `</script` esa HTML'ni buzadi. Hajmi ham kichik qolsin (har sahifaning HTML'iga qo'shiladi).
 */
describe("EARLY_BOOT (<head> skripti)", () => {
  it("to'g'ri JavaScript, HTML'ni buzmaydi va kichik", () => {
    expect(() => new Function(EARLY_BOOT)).not.toThrow();
    expect(EARLY_BOOT).not.toMatch(/<\/script/i);
    expect(EARLY_BOOT.length).toBeLessThan(4000);
  });

  it("faqat ruxsat etilgan hodisalar va maydonlar (/api/e cleanProps: ≤ 8 ta, shaxsiy ma'lumotsiz)", () => {
    expect(EARLY_BOOT).toContain("name:'perf'");
    expect(EARLY_BOOT).toContain("name:'js_error'");
    const perf = EARLY_BOOT.match(/name:'perf',props:\{([^}]*)\}/)?.[1] ?? "";
    const keys = [...perf.matchAll(/(?:^|,)([a-z_]+):/g)].map((m) => m[1]);
    expect(keys).toEqual(["p", "lcp", "inp", "wt", "lt", "hyd", "tap", "d"]);
    // testlar va botlar (navigator.webdriver) statistikaga yozilmaydi
    expect(EARLY_BOOT).toContain("navigator.webdriver");
  });
});
