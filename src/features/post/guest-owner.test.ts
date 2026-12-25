import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/i18n/server", () => ({ getLocale: async () => "uz" }));
vi.mock("@/features/auth/session", () => ({ getSession: async () => null }));
vi.mock("@/features/auth/telegram-session", () => ({ AccountBlockedError: class extends Error {} }));
vi.mock("@/features/bot/user-client", () => ({ withUserClient: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ allowRate: async () => true }));

const { guestEmail, isGuestEmail, parseGuestCookie, verifiedGuestId } = await import("./guest-owner");
const { sha256hex } = await import("@/features/auth/telegram-web-login");

/** Kirmasdan joylash (2026-12-25): mehmon kaliti faqat xeshi mos bo'lsa va hisob haqiqatan mehmon bo'lsa qabul qilinadi */
describe("guest owner", () => {
  const id = "4b0c7a52-6f4c-4f3e-9c55-1d2e3f4a5b6c";
  const secret = "a".repeat(43);
  const admin = (meta: Record<string, unknown> | null) =>
    ({ auth: { admin: { getUserById: async () => ({ data: { user: meta ? { app_metadata: meta } : null }, error: null }) } } }) as never;

  it("texnik manzil", () => {
    expect(guestEmail()).toMatch(/^guest_[0-9a-f]{18}@guest\.ishuz\.local$/);
    expect(isGuestEmail(guestEmail())).toBe(true);
    expect(isGuestEmail("tg_1@telegram.ishuz.local")).toBe(false);
  });

  it("cookie formati", () => {
    expect(parseGuestCookie(`${id}.${secret}`)).toEqual({ id, secret });
    expect(parseGuestCookie(`${id}.short`)).toBeNull();
    expect(parseGuestCookie(undefined)).toBeNull();
  });

  it("kalit faqat mehmon hisobiga va xeshi mos bo'lsa", async () => {
    const raw = `${id}.${secret}`;
    expect(await verifiedGuestId(admin({ guest: true, guest_hash: sha256hex(secret) }), raw)).toBe(id);
    expect(await verifiedGuestId(admin({ guest: true, guest_hash: sha256hex("b".repeat(43)) }), raw)).toBeNull();
    // oddiy (Telegram) hisob — mehmon emas: kalit hech narsa bermaydi
    expect(await verifiedGuestId(admin({ tg_id: 5, guest_hash: sha256hex(secret) }), raw)).toBeNull();
    expect(await verifiedGuestId(admin(null), raw)).toBeNull();
  });
});
