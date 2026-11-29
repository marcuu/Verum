import { describe, it, expect } from "vitest";
import {
  buildRemaining,
  christmasesUntil,
  lifeWeekIndex,
  summersAtHome,
  summersWithAll,
  weekendsUntil,
  weeksUntil,
} from "@/lib/lifeCounters";
import type { Anchor } from "@/lib/types";

describe("summersAtHome", () => {
  it("counts this summer while it hasn't ended, through the summer they turn 18", () => {
    // Born 2020-03-10: turns 18 on 2038-03-10, before summer 2038 starts.
    const years = summersAtHome("2020-03-10", "2026-07-15");
    expect(years[0]).toBe(2026);
    expect(years[years.length - 1]).toBe(2037);
    expect(years).toHaveLength(12);
  });

  it("drops the current summer once 31 August has passed", () => {
    expect(summersAtHome("2020-03-10", "2026-09-01")[0]).toBe(2027);
    expect(summersAtHome("2020-03-10", "2026-08-31")[0]).toBe(2026);
  });

  it("keeps the summer a child turns 18 in, if they're 17 on 1 June", () => {
    // Turns 18 on 2038-07-01 — still 17 when summer 2038 begins.
    const years = summersAtHome("2020-07-01", "2026-01-01");
    expect(years[years.length - 1]).toBe(2038);
    // Turning 18 exactly on 1 June means already gone.
    const june1 = summersAtHome("2020-06-01", "2026-01-01");
    expect(june1[june1.length - 1]).toBe(2037);
  });

  it("handles a child not yet born", () => {
    // Due 2027-10-01: misses summer 2027, then 18 summers 2028–2045.
    const years = summersAtHome("2027-10-01", "2026-11-29");
    expect(years[0]).toBe(2028);
    expect(years).toHaveLength(18);
    // Born mid-summer: that summer counts.
    expect(summersAtHome("2027-07-15", "2026-11-29")[0]).toBe(2027);
  });

  it("returns nothing for a child already grown", () => {
    expect(summersAtHome("2000-01-01", "2026-11-29")).toEqual([]);
  });

  it("handles a leap-day birth (18th birthday resolves to 1 March)", () => {
    // 2024-02-29 + 18y → 2042-03-01 (no Feb 29 in 2042); summer 2042 excluded.
    const years = summersAtHome("2024-02-29", "2026-11-29");
    expect(years[years.length - 1]).toBe(2041);
    expect(years).toHaveLength(15);
  });
});

describe("summersWithAll", () => {
  it("is the overlap of every child's summers", () => {
    // Older leaves after 2037; younger born 2028.
    const all = summersWithAll(["2020-03-10", "2028-02-01"], "2026-11-29");
    expect(all?.[0]).toBe(2028);
    expect(all?.[all.length - 1]).toBe(2037);
  });

  it("is null with no children and empty when they never overlap", () => {
    expect(summersWithAll([], "2026-11-29")).toBeNull();
    expect(summersWithAll(["2005-01-01", "2026-01-01"], "2026-11-29")).toEqual([]);
  });
});

describe("christmasesUntil", () => {
  it("counts 25 Decembers from today up to (not including) the anchor", () => {
    expect(christmasesUntil("2030-01-01", "2026-11-29")).toBe(4); // 26,27,28,29
    expect(christmasesUntil("2029-12-25", "2026-11-29")).toBe(3); // anchor day excluded
    expect(christmasesUntil("2029-12-26", "2026-11-29")).toBe(4);
  });

  it("counts today if today is Christmas", () => {
    expect(christmasesUntil("2027-01-01", "2026-12-25")).toBe(1);
    expect(christmasesUntil("2027-01-01", "2026-12-26")).toBe(0);
  });

  it("is zero for past anchors and today", () => {
    expect(christmasesUntil("2020-01-01", "2026-11-29")).toBe(0);
    expect(christmasesUntil("2026-11-29", "2026-11-29")).toBe(0);
  });
});

describe("weeksUntil / weekendsUntil", () => {
  it("counts whole weeks, zero once passed", () => {
    expect(weeksUntil("2026-12-13", "2026-11-29")).toBe(2);
    expect(weeksUntil("2026-12-12", "2026-11-29")).toBe(1);
    expect(weeksUntil("2026-11-01", "2026-11-29")).toBe(0);
  });

  it("weeks span a leap day correctly", () => {
    // 2028-02-01 → 2028-03-07 is 35 days (Feb 2028 has 29).
    expect(weeksUntil("2028-03-07", "2028-02-01")).toBe(5);
  });

  it("counts the weekend you're in, through the last one before the anchor", () => {
    // 2026-11-29 is a Sunday: this weekend (Sat 28th) counts.
    expect(weekendsUntil("2026-12-06", "2026-11-29")).toBe(2); // 28th, 5th
    // From Monday 30th: Sat 5th, 12th.
    expect(weekendsUntil("2026-12-13", "2026-11-30")).toBe(2);
    // Anchor on a Saturday excludes that weekend.
    expect(weekendsUntil("2026-12-12", "2026-11-30")).toBe(1);
  });

  it("roughly 52 weekends a year, zero in the past", () => {
    expect(weekendsUntil("2027-11-30", "2026-11-30")).toBe(52);
    expect(weekendsUntil("2020-01-01", "2026-11-30")).toBe(0);
  });
});

describe("lifeWeekIndex", () => {
  it("indexes from the Monday of the DOB week", () => {
    expect(lifeWeekIndex("2000-01-03", "2000-01-03")).toBe(0);
    expect(lifeWeekIndex("2000-01-09", "2000-01-03")).toBe(0); // same week
    expect(lifeWeekIndex("2000-01-10", "2000-01-03")).toBe(1);
    expect(lifeWeekIndex("1999-12-01", "2000-01-03")).toBeNull();
  });
});

describe("buildRemaining", () => {
  const a = (id: number, kind: Anchor["kind"], date: string, extra: Partial<Anchor> = {}): Anchor => ({
    id,
    kind,
    date,
    title: `anchor ${id}`,
    person: null,
    ...extra,
  });

  it("assembles children, all-children, FIRE and pension rows", () => {
    const m = buildRemaining(
      [
        a(1, "child_birth", "2020-03-10", { person: "A" }),
        a(2, "child_birth", "2028-02-01", { person: "B" }),
        a(3, "fire", "2040-06-01"),
        a(4, "pension", "2060-12-19"),
        a(5, "other", "2010-01-01"),
      ],
      "2026-11-29"
    );
    expect(m.children.map((c) => [c.name, c.unborn])).toEqual([
      ["A", false],
      ["B", true],
    ]);
    expect(m.allChildren?.summers).toBe(10);
    expect(m.fire).toHaveLength(1);
    expect(m.fire[0].past).toBe(false);
    expect(m.pension[0].christmases).toBe(34);
    expect(m.countdowns[0]).toMatchObject({ anchorId: 5, past: true, weeks: 0 });
  });

  it("omits the all-children row with a single child and copes with no anchors", () => {
    expect(buildRemaining([a(1, "child_birth", "2020-01-01")], "2026-11-29").allChildren).toBeNull();
    const empty = buildRemaining([], "2026-11-29");
    expect(empty.children).toEqual([]);
    expect(empty.countdowns).toEqual([]);
  });

  it("falls back to the title when no person is given", () => {
    const m = buildRemaining([a(1, "child_birth", "2020-01-01", { title: "First born" })], "2026-11-29");
    expect(m.children[0].name).toBe("First born");
  });
});
