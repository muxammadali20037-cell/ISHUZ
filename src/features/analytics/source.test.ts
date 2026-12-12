import { describe, expect, it } from "vitest";
import { cleanProps } from "./events";
import { cleanKey, decodeTouch, deriveTouch, encodeTouch, sourceFromReferrer, touchProps } from "./source";

const HOST = "ishtopdim.uz";
const touch = (search = "", referrer = "", hash = "") => deriveTouch({ search, referrer, host: HOST, hash });

describe("trafik manbasi: deriveTouch", () => {
  it("utm belgilari ustun turadi va tozalanadi", () => {
    expect(touch("?utm_source=Telegram&utm_medium=post&utm_campaign=Kanal 5-dekabr", "https://www.google.com/")).toEqual({
      src: "telegram",
      med: "post",
      cmp: "kanal_5-dekabr",
    });
  });

  it("utm_source bo'sh yoki faqat belgilar bo'lsa — keyingi qoidalarga o'tadi", () => {
    expect(touch("?utm_source=%20%20", "https://t.me/")).toEqual({ src: "telegram", med: "social" });
    expect(touch("?utm_source=!!!", "")).toEqual({ src: "direct" });
  });

  it("o'rnatilgan sayt (PWA) va Google Play ilovasi", () => {
    expect(touch("?source=pwa")).toEqual({ src: "pwa", med: "app" });
    expect(touch("?app=android")).toEqual({ src: "android_app", med: "app" });
    expect(touch("", "android-app://uz.ishtopdim.app")).toEqual({ src: "android_app", med: "app" });
  });

  it("boshqa ma'nodagi ?source= qiymati manba hisoblanmaydi", () => {
    expect(touch("?source=quick")).toEqual({ src: "direct" });
  });

  it("Telegram Mini App: hash'dagi ma'lumot va startapp parametri", () => {
    expect(touch("", "", "#tgWebAppData=query_id%3D1&tgWebAppStartParam=vac_123&tgWebAppVersion=8.0")).toEqual({
      src: "telegram",
      med: "mini_app",
      cmp: "vac_123",
    });
    expect(touch("", "", "#tgWebAppData=x")).toEqual({ src: "telegram", med: "mini_app" });
  });

  it("referrer: qidiruv tizimlari, ijtimoiy tarmoqlar, boshqa saytlar", () => {
    expect(touch("", "https://www.google.co.uz/")).toEqual({ src: "google", med: "organic" });
    expect(touch("", "https://yandex.uz/search/?text=ish")).toEqual({ src: "yandex", med: "organic" });
    expect(touch("", "https://ya.ru/")).toEqual({ src: "yandex", med: "organic" });
    expect(touch("", "https://l.instagram.com/?u=x")).toEqual({ src: "instagram", med: "social" });
    expect(touch("", "https://m.facebook.com/")).toEqual({ src: "facebook", med: "social" });
    expect(touch("", "https://www.tiktok.com/@ishtopdim")).toEqual({ src: "tiktok", med: "social" });
    expect(touch("", "https://web.telegram.org/k/")).toEqual({ src: "telegram", med: "social" });
    expect(touch("", "https://olx.uz/d/rabota/")).toEqual({ src: "olx.uz", med: "referral" });
  });

  it("saytning o'zi va noto'g'ri referrer — to'g'ridan-to'g'ri", () => {
    expect(touch("", "https://ishtopdim.uz/jobs")).toEqual({ src: "direct" });
    expect(touch("", "https://www.ishtopdim.uz/")).toEqual({ src: "direct" });
    expect(touch("", "not a url")).toEqual({ src: "direct" });
    expect(touch("", "")).toEqual({ src: "direct" });
    expect(sourceFromReferrer("javascript:alert(1)", HOST)).toBeNull();
  });
});

describe("trafik manbasi: cookie qiymati", () => {
  it("encode → decode bir xil natija beradi", () => {
    for (const t of [{ src: "telegram", med: "post", cmp: "kanal" }, { src: "google", med: "organic" }, { src: "x" }]) {
      expect(decodeTouch(encodeURIComponent(encodeTouch(t)))).toEqual(t);
      expect(decodeTouch(encodeTouch(t))).toEqual(t);
    }
  });

  it("buzilgan yoki soxta qiymat qabul qilinmaydi", () => {
    expect(decodeTouch(undefined)).toBeNull();
    expect(decodeTouch("")).toBeNull();
    expect(decodeTouch("%E0%A4%A")).toBeNull();
    expect(decodeTouch("Tele Gram|x|y")).toBeNull();
    expect(decodeTouch("telegram|<script>|y")).toBeNull();
    expect(decodeTouch("|social|")).toBeNull();
  });

  it("statistika props'iga to'liq o'tadi (cleanProps kesmaydi)", () => {
    const t = touch("?utm_source=instagram&utm_medium=reels&utm_campaign=yangi.yil-2027");
    expect(cleanProps(touchProps(t))).toEqual({ src: "instagram", med: "reels", cmp: "yangi.yil-2027" });
  });

  it("cleanKey uzunlikni cheklaydi va chetdagi belgilarni olib tashlaydi", () => {
    expect(cleanKey("a".repeat(50))).toHaveLength(32);
    expect(cleanKey("__abc--")).toBe("abc");
    expect(cleanKey(null)).toBeUndefined();
  });
});
