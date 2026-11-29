import { describe, expect, it } from "vitest";
import { toReasonCode } from "./codes";

const RE = /^[a-z0-9_.]{2,64}$/;

describe("toReasonCode", () => {
  it("xato matnini security_events CHECK formatiga keltiradi", () => {
    expect(toReasonCode("verifyOtp: Token has expired or is invalid")).toBe("verifyotp_token_has_expired_or_is_invalid");
    expect(toReasonCode("generateLink: no token")).toBe("generatelink_no_token");
    expect(toReasonCode("PGRST301")).toBe("pgrst301");
  });
  it("tayyor kod o'zgarmaydi", () => {
    expect(toReasonCode("otp.bruteforce")).toBe("otp.bruteforce");
    expect(toReasonCode("no_user")).toBe("no_user");
  });
  it("bo'sh yoki juda qisqa — fallback", () => {
    expect(toReasonCode("")).toBe("unknown");
    expect(toReasonCode(null)).toBe("unknown");
    expect(toReasonCode("!")).toBe("unknown");
    expect(toReasonCode("x")).toBe("unknown");
  });
  it("har doim CHECK'dan o'tadi (uzun, kirill, belgilar)", () => {
    for (const s of ["a".repeat(500), "Ошибка входа", "  __x__  ", "updateUserById: A user with this email address has already been registered", "a:b"]) {
      expect(toReasonCode(s)).toMatch(RE);
    }
  });
});
