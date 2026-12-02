import { describe, expect, it } from "vitest";
import { assetLinks, OPEN_LINKS_IN_APP, parseFingerprints } from "./asset-links";

const FP = "A3:DB:C2:B5:F6:2E:E4:18:4F:BD:AF:99:DD:32:80:34:89:96:AE:25:5F:43:40:67:4A:52:AD:74:99:91:16:84";

describe("assetlinks.json", () => {
  it("barmoq izi yo'q bo'lsa — bo'sh ro'yxat", () => {
    expect(assetLinks("uz.ishtopdim.app", [])).toEqual([]);
  });

  it("barmoq izlari: katta harf, bo'sh joy va noto'g'risi tashlanadi", () => {
    expect(parseFingerprints(` ${FP.toLowerCase()} , xyz,`)).toEqual([FP]);
    expect(parseFingerprints(undefined)).toEqual([]);
  });

  it("bog'lanish saqlanadi (TWA brauzer panelisiz), havolalar esa ilovaga berilmaydi (Android 15+ qoidasi)", () => {
    expect(OPEN_LINKS_IN_APP).toBe(false);
    const st = (assetLinks("uz.ishtopdim.app", [FP]) as Array<Record<string, unknown>>)[0]!;
    expect(st.relation).toEqual(["delegate_permission/common.handle_all_urls"]);
    expect(st.target).toEqual({ namespace: "android_app", package_name: "uz.ishtopdim.app", sha256_cert_fingerprints: [FP] });
    // Hujjat: bitta dynamic_app_link_components, mos qoida topilmasa havola ilovani ochmaydi
    expect(st.relation_extensions).toEqual({
      "delegate_permission/common.handle_all_urls": { dynamic_app_link_components: [{ "/": "*", exclude: true }] },
    });
  });

  it("qaytarish oson: openLinksInApp=true — qoida yo'q, havolalar yana ilovada", () => {
    const st = (assetLinks("uz.ishtopdim.app", [FP], true) as Array<Record<string, unknown>>)[0]!;
    expect(st).not.toHaveProperty("relation_extensions");
  });
});
