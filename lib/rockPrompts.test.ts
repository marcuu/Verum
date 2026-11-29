import { describe, it, expect } from "vitest";
import { adventureStreak, linkableRocks, promptWindow, rockPrompts } from "@/lib/rockPrompts";
import type { Rock } from "@/lib/types";

const rock = (id: number, start_date: string, end_date: string, extra: Partial<Rock> = {}): Rock => ({
  id,
  title: `r${id}`,
  start_date,
  end_date,
  category: "adventure",
  tier: "monthly",
  forecast_p: null,
  status: "planned",
  aim_id: null,
  intent: null,
  reflection: null,
  ...extra,
});

describe("rockPrompts", () => {
  const today = "2026-11-29";

  it("asks 'before' from 7 days out until the day before", () => {
    expect(rockPrompts([rock(1, "2026-12-06", "2026-12-07")], today)).toEqual([
      expect.objectContaining({ kind: "before", days: 7 }),
    ]);
    expect(rockPrompts([rock(1, "2026-11-30", "2026-12-01")], today)[0]).toMatchObject({ kind: "before", days: 1 });
    expect(rockPrompts([rock(1, "2026-12-07", "2026-12-08")], today)).toEqual([]); // 8 days out
    expect(rockPrompts([rock(1, "2026-11-29", "2026-12-01")], today)).toEqual([]); // starts today
  });

  it("asks 'after' from the day after it ends for 7 days", () => {
    expect(rockPrompts([rock(1, "2026-11-20", "2026-11-28")], today)[0]).toMatchObject({ kind: "after", days: 1 });
    expect(rockPrompts([rock(1, "2026-11-20", "2026-11-22")], today)[0]).toMatchObject({ kind: "after", days: 7 });
    expect(rockPrompts([rock(1, "2026-11-20", "2026-11-21")], today)).toEqual([]); // 8 days ago
    expect(rockPrompts([rock(1, "2026-11-20", "2026-11-29")], today)).toEqual([]); // ends today
  });

  it("stops once answered, and never prompts for dropped rocks", () => {
    expect(rockPrompts([rock(1, "2026-12-01", "2026-12-01", { intent: "x" })], today)).toEqual([]);
    expect(rockPrompts([rock(1, "2026-11-20", "2026-11-28", { reflection: "x" })], today)).toEqual([]);
    expect(rockPrompts([rock(1, "2026-12-01", "2026-12-01", { status: "dropped" })], today)).toEqual([]);
    expect(rockPrompts([rock(1, "2026-11-20", "2026-11-28", { status: "dropped" })], today)).toEqual([]);
  });

  it("still asks 'after' for a rock already marked done", () => {
    expect(rockPrompts([rock(1, "2026-11-20", "2026-11-28", { status: "done" })], today)[0].kind).toBe("after");
  });

  it("orders 'after' prompts first", () => {
    const p = rockPrompts([rock(1, "2026-12-01", "2026-12-01"), rock(2, "2026-11-20", "2026-11-28")], today);
    expect(p.map((x) => x.kind)).toEqual(["after", "before"]);
  });
});

describe("adventureStreak", () => {
  const done = (id: number, s: string, e: string, extra: Partial<Rock> = {}) =>
    rock(id, s, e, { status: "done", ...extra });

  it("counts consecutive months back from this month or last", () => {
    const rocks = [done(1, "2026-09-05", "2026-09-06"), done(2, "2026-10-10", "2026-10-10"), done(3, "2026-11-01", "2026-11-02")];
    expect(adventureStreak(rocks, "2026-11-29")).toEqual({ current: 3, best: 3, thisMonth: true });
    // In December before any adventure: still alive at 3, this month open.
    expect(adventureStreak(rocks, "2026-12-03")).toEqual({ current: 3, best: 3, thisMonth: false });
    // In January with December empty: broken.
    expect(adventureStreak(rocks, "2027-01-10").current).toBe(0);
  });

  it("counts a rock for every month it touches, across the year boundary", () => {
    const s = adventureStreak([done(1, "2026-12-28", "2027-01-03")], "2027-01-15");
    expect(s).toEqual({ current: 2, best: 2, thisMonth: true });
  });

  it("ignores planned, dropped and non-adventure rocks", () => {
    const rocks = [
      rock(1, "2026-11-01", "2026-11-02"),
      done(2, "2026-11-03", "2026-11-03", { status: "dropped" }),
      done(3, "2026-11-04", "2026-11-04", { category: "family" }),
    ];
    expect(adventureStreak(rocks, "2026-11-29").current).toBe(0);
  });

  it("remembers the best run", () => {
    const rocks = [done(1, "2025-01-01", "2025-01-01"), done(2, "2025-02-01", "2025-02-01"), done(3, "2025-03-01", "2025-03-01"), done(4, "2026-11-01", "2026-11-01")];
    expect(adventureStreak(rocks, "2026-11-29")).toMatchObject({ current: 1, best: 3 });
  });
});

describe("linkableRocks / promptWindow", () => {
  it("offers rocks touching the day or ended within 7 days, never future or dropped", () => {
    const rocks = [
      rock(1, "2026-11-28", "2026-11-30"),
      rock(2, "2026-11-10", "2026-11-22"),
      rock(3, "2026-11-10", "2026-11-21"),
      rock(4, "2026-11-30", "2026-12-01"),
      rock(5, "2026-11-28", "2026-11-29", { status: "dropped" }),
    ];
    expect(linkableRocks(rocks, "2026-11-29").map((r) => r.id)).toEqual([1, 2]);
  });

  it("looks back far enough for the streak and ahead for prompts", () => {
    expect(promptWindow("2026-11-29")).toEqual({ from: "2024-11-01", to: "2026-12-06" });
  });
});
