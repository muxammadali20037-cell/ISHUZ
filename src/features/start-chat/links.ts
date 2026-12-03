/** Vakansiya joylash — yordamchi bilan alohida ekran (ishchi e'loni esa chatning o'zida, 3-bosqich) */
export function vacancyHref(text = ""): string {
  const q = text.replace(/\s+/g, " ").trim().slice(0, 300);
  return `/post/vacancy?${new URLSearchParams({ ai: "1", ...(q ? { q } : {}) }).toString()}`;
}

/** Bosh ekran konteyneri — kompyuterda keng (ega, 2026-11-23: "sahifa juda tor") */
export const HOME_WIDTH = "mx-auto w-full max-w-2xl px-4 sm:px-6 lg:max-w-5xl xl:max-w-6xl 2xl:max-w-7xl";
