import { describe, it, expect } from "vitest";
import { firstSaturday, reviewYearFor, rocksToScore } from "@/lib/review";
import type { Rock } from "@/lib/types";

const rock = (id: number, s: string, e: string, status: Rock["status"] = "planned"): Rock => ({
  id, title: `r${id}`, start_date: s, end_date: e, category: "other", tier: "other",
  forecast_p: null, status, aim_id: null, intent: null, reflection: null,
});

describe("reviewYearFor", () => {
  it("offers the current year in December and the old one in early January", () => {
    expect(reviewYearFor("2026-12-01")).toBe(2026);
    expect(reviewYearFor("2026-12-31")).toBe(2026);
    expect(reviewYearFor("2027-01-15")).toBe(2026);
    expect(reviewYearFor("2027-01-16")).toBeNull();
    expect(reviewYearFor("2026-11-30")).toBeNull();
  });
});

describe("rocksToScore", () => {
  it("lists planned rocks of the year that are already over", () => {
    const rocks = [
      rock(1, "2026-03-01", "2026-03-02"),
      rock(2, "2026-12-20", "2026-12-21"), // future
      rock(3, "2026-03-01", "2026-03-02", "done"),
      rock(4, "2025-12-30", "2026-01-02"), // straddles in
      rock(5, "2025-05-01", "2025-05-02"), // other year
    ];
    expect(rocksToScore(rocks, 2026, "2026-12-05").map((r) => r.id)).toEqual([1, 4]);
  });
});

describe("firstSaturday", () => {
  it("finds the month's first Saturday", () => {
    expect(firstSaturday(2027, 0)).toBe("2027-01-02");
    expect(firstSaturday(2026, 7)).toBe("2026-08-01"); // 1 Aug 2026 is a Saturday
    expect(firstSaturday(2027, 4)).toBe("2027-05-01");
  });
});
