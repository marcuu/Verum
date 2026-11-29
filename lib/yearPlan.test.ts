import { describe, it, expect } from "vitest";
import {
  daysInMonth,
  isWeekendISO,
  lacksMisogi,
  monthSpans,
  monthsWithoutMonthly,
  rocksOnDay,
  weekendStats,
  weekendsOfYear,
} from "@/lib/yearPlan";
import type { Rock } from "@/lib/types";

const rock = (id: number, start_date: string, end_date: string, extra: Partial<Rock> = {}): Rock => ({
  id,
  title: `r${id}`,
  start_date,
  end_date,
  category: "adventure",
  tier: "other",
  forecast_p: null,
  status: "planned",
  aim_id: null,
  intent: null,
  reflection: null,
  ...extra,
});

describe("calendar basics", () => {
  it("knows month lengths, leap Februaries included", () => {
    expect(daysInMonth(2026, 1)).toBe(28);
    expect(daysInMonth(2028, 1)).toBe(29);
    expect(daysInMonth(2100, 1)).toBe(28); // century, not leap
    expect(daysInMonth(2000, 1)).toBe(29);
    expect(daysInMonth(2026, 3)).toBe(30);
    expect(daysInMonth(2026, 11)).toBe(31);
  });

  it("spots weekends", () => {
    expect(isWeekendISO("2026-11-28")).toBe(true); // Sat
    expect(isWeekendISO("2026-11-29")).toBe(true); // Sun
    expect(isWeekendISO("2026-11-30")).toBe(false); // Mon
  });

  it("counts 52 or 53 weekends by Saturday", () => {
    expect(weekendsOfYear(2026)).toHaveLength(52);
    expect(weekendsOfYear(2022)[0]).toEqual({ sat: "2022-01-01", sun: "2022-01-02" });
    expect(weekendsOfYear(2022)).toHaveLength(53); // starts on a Saturday
    // A year starting on Sunday: that weekend belongs to the previous year.
    expect(weekendsOfYear(2023)[0].sat).toBe("2023-01-07");
    expect(weekendsOfYear(2022).at(-1)).toEqual({ sat: "2022-12-31", sun: "2023-01-01" });
  });
});

describe("monthSpans", () => {
  it("clips rocks to the month", () => {
    const { spans } = monthSpans([rock(1, "2026-01-28", "2026-02-03")], 2026, 1);
    expect(spans[0]).toMatchObject({ from: 1, to: 3, lane: 0 });
    const jan = monthSpans([rock(1, "2026-01-28", "2026-02-03")], 2026, 0);
    expect(jan.spans[0]).toMatchObject({ from: 28, to: 31 });
  });

  it("stacks overlapping rocks into lanes and reuses freed lanes", () => {
    const { spans, lanes } = monthSpans(
      [
        rock(1, "2026-03-01", "2026-03-10"),
        rock(2, "2026-03-05", "2026-03-06"),
        rock(3, "2026-03-11", "2026-03-12"),
      ],
      2026,
      2
    );
    expect(lanes).toBe(2);
    expect(spans.find((s) => s.rock.id === 2)?.lane).toBe(1);
    expect(spans.find((s) => s.rock.id === 3)?.lane).toBe(0);
  });

  it("ignores rocks outside the month", () => {
    expect(monthSpans([rock(1, "2026-05-01", "2026-05-02")], 2026, 2)).toEqual({ spans: [], lanes: 0 });
  });
});

describe("weekendStats", () => {
  it("splits every weekend into booked, left or passed unplanned", () => {
    const rocks = [
      rock(1, "2026-01-03", "2026-01-03"), // Sat, past
      rock(2, "2026-12-04", "2026-12-07"), // spans the weekend of the 5th
      rock(3, "2026-12-12", "2026-12-13", { status: "dropped" }), // doesn't count
    ];
    const s = weekendStats(2026, rocks, "2026-11-30");
    expect(s.total).toBe(52);
    expect(s.booked).toBe(2);
    // Future unbooked: Dec 12, 19, 26 → 3.
    expect(s.left).toBe(3);
    expect(s.booked + s.left + s.passedUnplanned).toBe(s.total);
  });

  it("counts the weekend you're in as still left", () => {
    // Sunday 2026-11-29: the weekend of the 28th is still running.
    const s = weekendStats(2026, [], "2026-11-29");
    expect(s.left).toBe(5); // Nov 28, Dec 5, 12, 19, 26
  });

  it("everything is left for a future year and passed for a past one", () => {
    expect(weekendStats(2030, [], "2026-11-29").left).toBe(weekendsOfYear(2030).length);
    expect(weekendStats(2020, [], "2026-11-29").passedUnplanned).toBe(weekendsOfYear(2020).length);
  });
});

describe("flags", () => {
  it("lists months with no monthly-tier rock; dropped and other tiers don't count", () => {
    const rocks = [
      rock(1, "2026-01-30", "2026-02-02", { tier: "monthly" }), // covers Jan + Feb
      rock(2, "2026-03-10", "2026-03-11", { tier: "monthly", status: "dropped" }),
      rock(3, "2026-04-10", "2026-04-11", { tier: "other" }),
    ];
    expect(monthsWithoutMonthly(2026, rocks)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it("flags a year without a live misogi", () => {
    expect(lacksMisogi(2026, [])).toBe(true);
    expect(lacksMisogi(2026, [rock(1, "2026-06-01", "2026-06-03", { tier: "misogi" })])).toBe(false);
    expect(lacksMisogi(2026, [rock(1, "2026-06-01", "2026-06-03", { tier: "misogi", status: "dropped" })])).toBe(true);
    // A misogi straddling New Year counts for both years.
    const ny = [rock(1, "2026-12-30", "2027-01-02", { tier: "misogi" })];
    expect(lacksMisogi(2026, ny)).toBe(false);
    expect(lacksMisogi(2027, ny)).toBe(false);
  });
});

describe("rocksOnDay", () => {
  it("is inclusive of both ends", () => {
    const rocks = [rock(1, "2026-05-01", "2026-05-03")];
    expect(rocksOnDay(rocks, "2026-05-01")).toHaveLength(1);
    expect(rocksOnDay(rocks, "2026-05-03")).toHaveLength(1);
    expect(rocksOnDay(rocks, "2026-05-04")).toHaveLength(0);
  });
});
