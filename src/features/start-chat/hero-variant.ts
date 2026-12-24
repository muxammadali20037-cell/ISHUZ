/**
 * Bosh sahifa tepasidagi ko'k oyna namunalari (ega, 2026-12-24: «rasmmi, videomi?»; home-hero.tsx): ?hero=a|b|c.
 * a — kasb rasmlari fonda; b — jonli e'lonlar qatori; c — kasb kartochkalari.
 */
export type HeroVariant = "photos" | "live" | "cards";

export function parseHeroVariant(v: unknown): HeroVariant | null {
  return v === "a" || v === "photos" ? "photos" : v === "b" || v === "live" ? "live" : v === "c" || v === "cards" ? "cards" : null;
}
