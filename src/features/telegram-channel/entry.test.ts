import { describe, expect, it } from "vitest";
import { CHANNEL_UTM, channelEntryRedirect } from "./entry";

describe("kanal postidan kelish", () => {
  it("eski «E'lon berish» havolasi (kanal belgisi bilan) — bosh sahifaga, belgi saqlanadi", () => {
    expect(channelEntryRedirect({ utm_source: "telegram", utm_medium: "kanal" })).toBe(`/?${CHANNEL_UTM}`);
  });
  it("saytning o'zidan (belgisiz yoki boshqa manba) — shakl avvalgidek ochiladi", () => {
    expect(channelEntryRedirect({})).toBeNull();
    expect(channelEntryRedirect({ utm_source: "telegram" })).toBeNull();
    expect(channelEntryRedirect({ utm_source: "instagram", utm_medium: "kanal" })).toBeNull();
    expect(channelEntryRedirect({ utm_source: ["telegram"], utm_medium: ["kanal"] })).toBeNull();
  });
});
