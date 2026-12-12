import { describe, expect, it } from "vitest";
import { UNKNOWN_SOURCE, aggregateSources, type SourceEventRow } from "./sources";

const ev = (name: string, props: unknown, who: { p?: string; a?: string } = {}): SourceEventRow => ({
  name,
  props,
  profile_id: who.p ?? null,
  anon_id: who.a ?? null,
});

describe("trafik manbalari jadvali", () => {
  it("tashrifchilar noyob, kirishlar har biri, konversiyalar manbasi bo'yicha", () => {
    const rows = aggregateSources([
      ev("landing", { src: "telegram", cmp: "kanal" }, { a: "anon_aaaaaaaa" }),
      ev("landing", { src: "telegram" }, { a: "anon_aaaaaaaa" }),
      ev("landing", { src: "telegram" }, { p: "p1" }),
      ev("landing", { src: "google", med: "organic" }, { a: "anon_bbbbbbbb" }),
      ev("landing", { src: "direct" }, { a: "anon_cccccccc" }),
      ev("post_publish", { entity: "vacancy", src: "telegram" }, { p: "p1" }),
      ev("application_submit", { src: "google" }, { p: "p2" }),
      ev("employer_register", { src: "telegram" }, { p: "p1" }),
    ]);
    expect(rows).toEqual([
      { src: "telegram", visitors: 2, sessions: 3, posts: 1, applications: 0, employers: 1 },
      { src: "google", visitors: 1, sessions: 1, posts: 0, applications: 1, employers: 0 },
      { src: "direct", visitors: 1, sessions: 1, posts: 0, applications: 0, employers: 0 },
    ]);
  });

  it("manbasiz eski konversiyalar 'unknown' qatorida va doim oxirida", () => {
    const rows = aggregateSources([
      ev("post_publish", { entity: "worker", source: "ai" }, { p: "p1" }),
      ev("post_publish", null, { p: "p2" }),
      ev("landing", { src: "instagram" }, { a: "anon_dddddddd" }),
    ]);
    expect(rows.map((r) => r.src)).toEqual(["instagram", UNKNOWN_SOURCE]);
    expect(rows[1]).toMatchObject({ posts: 2, visitors: 0, sessions: 0 });
  });

  it("manbasiz landing hisobga olinmaydi; bo'sh ro'yxat — bo'sh jadval", () => {
    expect(aggregateSources([ev("landing", {}, { a: "anon_eeeeeeee" }), ev("landing", ["x"], {})])).toEqual([]);
    expect(aggregateSources([])).toEqual([]);
  });
});
