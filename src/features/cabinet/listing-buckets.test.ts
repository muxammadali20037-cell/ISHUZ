import { describe, expect, it } from "vitest";
import { bucketHref, bucketSlug, masterBucket, parseBucket, vacancyBucket, workerBucket } from "./listing-buckets";

describe("E'lonlarim yorliqlari (Faol · To'xtatilgan · Yakunlangan · Qoralama)", () => {
  it("vakansiya holatlari", () => {
    expect(["active", "pending_review", "rejected"].map(vacancyBucket)).toEqual(["active", "active", "active"]);
    expect(["paused", "hidden"].map(vacancyBucket)).toEqual(["paused", "paused"]);
    expect(["closed", "expired"].map(vacancyBucket)).toEqual(["finished", "finished"]);
    expect(vacancyBucket("draft")).toBe("draft");
  });

  it("ish izlovchi e'loni", () => {
    const now = Date.parse("2026-11-21T10:00:00Z");
    const w = (o: Partial<Parameters<typeof workerBucket>[0]>) => workerBucket({ status: "stopped", listedUntil: null, moderationState: "saved", ...o }, now);
    expect(w({ status: "listed", moderationState: "listed" })).toBe("active");
    // egasi to'xtatgan — qayta faollashtirsa bo'ladi
    expect(w({ paused: true })).toBe("paused");
    // harakat kutadi — Faol'da (holat belgisi bilan)
    expect(w({ moderationState: "review" })).toBe("active");
    expect(w({ moderationState: "phone_required" })).toBe("active");
    // «Ishga joylashdim» va muddati tugagan — arxiv
    expect(w({ moderationState: "closed" })).toBe("finished");
    expect(w({ status: "payment_required", listedUntil: "2026-11-01T00:00:00Z", moderationState: "payment_required" })).toBe("finished");
    expect(w({ listedUntil: "2026-11-01T00:00:00Z" })).toBe("finished");
    // saqlangan, joylash so'ralmagan; oxirigacha to'ldirilmagan — qoralama
    expect(w({})).toBe("draft");
    expect(w({ completed: false, status: "listed" })).toBe("draft");
  });

  it("usta e'loni", () => {
    expect(["active", "pending_review", "rejected"].map(masterBucket)).toEqual(["active", "active", "active"]);
    expect(masterBucket("hidden")).toBe("paused");
    expect(masterBucket("draft")).toBe("draft");
  });

  it("URL qiymati", () => {
    expect(parseBucket(undefined)).toBe("active");
    expect(parseBucket("toxtatilgan")).toBe("paused");
    expect(parseBucket(["yakunlangan"])).toBe("finished");
    expect(parseBucket("qoralama")).toBe("draft");
    expect(parseBucket("boshqa")).toBe("active");
    // eski havolalar (Telegram xabarlarida) — arxivni ochadi
    expect(parseBucket("yopilgan")).toBe("finished");
    expect(parseBucket("tugagan")).toBe("finished");
    expect(bucketSlug("finished")).toBe("yakunlangan");
    expect(bucketHref("active")).toBe("/cabinet/elonlar");
    expect(bucketHref("draft")).toBe("/cabinet/elonlar?holat=qoralama");
  });
});
