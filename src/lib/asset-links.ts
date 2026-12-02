/**
 * Digital Asset Links (`/.well-known/assetlinks.json`) javobi.
 *
 * `delegate_permission/common.handle_all_urls` bog'lanishi Android ilovani (Trusted Web Activity) sayt bilan bog'laydi:
 * Chrome shu bog'lanishni ko'rib, ilovada brauzer panelini yashiradi. Shu bog'lanish tufayli Android Google yoki Telegram'dagi
 * ishtopdim.uz havolasini ham ilovada ochardi (App Links). 2026-12-02 dan ega talabi: havola brauzerda sayt bo'lib ochilsin,
 * ilova faqat o'z belgisidan ochilsin.
 *
 * Android 15+ (Google xizmatlari bor qurilmalar) `relation_extensions` → `dynamic_app_link_components` qoidalarini o'qiydi.
 * Yagona «hammasi chiqarilsin» qoidasi havolalarni ilovaga bermaydi, bog'lanishning o'zi esa o'zgarmaydi. Android 14 va
 * eskisi bu maydonni e'tiborsiz qoldiradi — u yerda foydalanuvchi ilova sozlamasidagi «Havolalarni ochish»ni o'chiradi.
 * Qurilma faylni vaqti-vaqti bilan qayta o'qiydi, o'zgarish darhol emas, bir necha kunda yetib boradi.
 * https://developer.android.com/training/app-links/configure-assetlinks
 */
const RELATION = "delegate_permission/common.handle_all_urls";

/** Havolalar ilovada ochilsinmi. `false` — brauzerda (sayt), ilova faqat o'z belgisidan. */
export const OPEN_LINKS_IN_APP = false;

const FINGERPRINT = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;

export function parseFingerprints(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((f) => f.trim().toUpperCase())
    .filter((f) => FINGERPRINT.test(f));
}

export function assetLinks(packageName: string, fingerprints: string[], openLinksInApp = OPEN_LINKS_IN_APP): unknown[] {
  if (!fingerprints.length) return [];
  return [
    {
      relation: [RELATION],
      target: { namespace: "android_app", package_name: packageName, sha256_cert_fingerprints: fingerprints },
      ...(openLinksInApp
        ? {}
        : { relation_extensions: { [RELATION]: { dynamic_app_link_components: [{ "/": "*", exclude: true }] } } }),
    },
  ];
}
