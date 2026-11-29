import { describe, it, expect } from "vitest";
import { buildRemaining } from "@/lib/lifeCounters";
import { isLifeLayout, remainingHighlights, storyGroups } from "@/lib/planViews";
import type { Aim, Anchor, Chapter } from "@/lib/types";

const anchor = (id: number, kind: Anchor["kind"], date: string, title = `a${id}`, person: string | null = null): Anchor => ({ id, kind, date, title, person });
const chapter = (id: number, start_date: string, end_date: string | null): Chapter => ({ id, title: `c${id}`, start_date, end_date, theme: null });
const aim = (id: number, extra: Partial<Aim> = {}): Aim => ({ id, chapter_id: null, title: `m${id}`, category: "other", target_year: null, forecast_p: null, status: "open", ...extra });

describe("isLifeLayout", () => {
  it("accepts only the three layouts", () => {
    expect(isLifeLayout("almanac")).toBe(true);
    expect(isLifeLayout("map")).toBe(true);
    expect(isLifeLayout("grid")).toBe(false);
    expect(isLifeLayout(null)).toBe(false);
  });
});

describe("remainingHighlights", () => {
  const today = "2026-11-29";

  it("leads with everyone-at-home, then each child, then FIRE/pension, then Christmases", () => {
    const m = buildRemaining(
      [
        anchor(1, "child_birth", "2021-04-12", "Ada born", "Ada"),
        anchor(2, "child_birth", "2027-03-02", "Ben due", "Ben"),
        anchor(3, "fire", "2038-06-01", "FIRE"),
        anchor(4, "pension", "2058-05-10", "Pension"),
        anchor(5, "birthday", "2029-08-20", "Mum's 70th"),
        anchor(6, "other", "2010-01-01", "Old"),
      ],
      today
    );
    const h = remainingHighlights(m);
    expect(h.map((x) => x.key)).toEqual(["all", "child-1", "child-2", "until-3", "until-4", "xmas-2", "xmas-5"]);
    expect(h[0]).toMatchObject({ value: "12", label: "summers with everyone at home", sub: "last 2038" });
    expect(h[2].sub).toBe("not yet born");
    expect(h[3]).toMatchObject({ value: "601", label: "weekends until FIRE" });
    expect(h[6]).toMatchObject({ value: "3", label: "Christmases before Mum's 70th" });
  });

  it("singularises a lone Christmas and skips past FIRE", () => {
    const m = buildRemaining([anchor(1, "other", "2027-02-01", "Trip"), anchor(2, "fire", "2020-01-01")], today);
    expect(remainingHighlights(m)).toEqual([
      { key: "xmas-1", value: "1", label: "Christmas before Trip", sub: "2027-02-01" },
    ]);
  });

  it("is empty with no anchors", () => {
    expect(remainingHighlights(buildRemaining([], today))).toEqual([]);
  });
});

describe("storyGroups", () => {
  const chapters = [chapter(2, "2010-01-01", null), chapter(1, "2000-01-01", "2009-12-31")];

  it("orders chapters and files anchors by date, aims by chapter then target year", () => {
    const g = storyGroups(
      chapters,
      [anchor(1, "other", "2015-05-01"), anchor(2, "other", "2001-01-01"), anchor(3, "other", "1990-01-01")],
      [aim(1, { chapter_id: 1, target_year: 2030 }), aim(2, { target_year: 2012 }), aim(3), aim(4, { chapter_id: 99, target_year: 2005 })]
    );
    expect(g.map((x) => x.chapter?.id ?? null)).toEqual([1, 2, null]);
    expect(g[0].items.map((i) => `${i.kind}${i.id}`)).toEqual(["anchor2", "aim4", "aim1"]);
    expect(g[1].items.map((i) => `${i.kind}${i.id}`)).toEqual(["aim2", "anchor1"]);
    expect(g[2].items.map((i) => `${i.kind}${i.id}`)).toEqual(["anchor3", "aim3"]);
  });

  it("omits the loose group when everything has a chapter, keeps empty chapters", () => {
    const g = storyGroups(chapters, [], []);
    expect(g).toHaveLength(2);
    expect(g.every((x) => x.items.length === 0)).toBe(true);
  });
});
