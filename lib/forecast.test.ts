import { describe, it, expect } from "vitest";
import {
  brierScore,
  byYear,
  collectForecasts,
  forecastLocked,
  parseForecast,
  reliabilityBins,
  resolutionPatch,
} from "@/lib/forecast";
import type { Aim, Rock } from "@/lib/types";

const rock = (id: number, extra: Partial<Rock>): Rock => ({
  id,
  title: `r${id}`,
  start_date: "2026-05-01",
  end_date: "2026-05-02",
  category: "adventure",
  tier: "monthly",
  forecast_p: 0.7,
  status: "done",
  aim_id: null,
  intent: null,
  reflection: null,
  ...extra,
});
const aim = (id: number, extra: Partial<Aim>): Aim => ({
  id,
  chapter_id: null,
  title: `a${id}`,
  category: "health",
  target_year: 2027,
  forecast_p: 0.4,
  status: "done",
  ...extra,
});

describe("brierScore", () => {
  it("is 0 when perfect, 1 when confidently wrong, 0.25 for always-50%", () => {
    expect(brierScore([{ p: 1, outcome: 1 }, { p: 0, outcome: 0 }])).toBe(0);
    expect(brierScore([{ p: 1, outcome: 0 }, { p: 0, outcome: 1 }])).toBe(1);
    expect(brierScore([{ p: 0.5, outcome: 1 }, { p: 0.5, outcome: 0 }])).toBe(0.25);
    expect(brierScore([{ p: 0.8, outcome: 1 }])).toBeCloseTo(0.04, 10);
  });

  it("is null with nothing to score", () => {
    expect(brierScore([])).toBeNull();
  });
});

describe("reliabilityBins", () => {
  it("bins by probability with p = 1 in the top bin", () => {
    const bins = reliabilityBins([
      { p: 0.72, outcome: 1 },
      { p: 0.78, outcome: 0 },
      { p: 1, outcome: 1 },
      { p: 0, outcome: 0 },
    ]);
    expect(bins).toHaveLength(10);
    expect(bins[7]).toMatchObject({ n: 2, observed: 0.5 });
    expect(bins[7].meanP).toBeCloseTo(0.75, 10);
    expect(bins[9]).toMatchObject({ n: 1, meanP: 1, observed: 1 });
    expect(bins[0]).toMatchObject({ n: 1, meanP: 0, observed: 0 });
    expect(bins[4]).toMatchObject({ n: 0, meanP: null, observed: null });
  });

  it("supports other bin counts", () => {
    expect(reliabilityBins([{ p: 0.5, outcome: 1 }], 5)[2].n).toBe(1);
  });
});

describe("collectForecasts / byYear", () => {
  it("keeps only resolved items with a forecast, scoring done as 1 and dropped as 0", () => {
    const fs = collectForecasts(
      [
        rock(1, {}),
        rock(2, { status: "dropped", forecast_p: 0.9 }),
        rock(3, { status: "planned" }),
        rock(4, { forecast_p: null }),
      ],
      [aim(1, {}), aim(2, { status: "open" })]
    );
    expect(fs.map((f) => [f.kind, f.id, f.outcome])).toEqual([
      ["rock", 1, 1],
      ["rock", 2, 0],
      ["aim", 1, 1],
    ]);
  });

  it("dates by resolution, falling back to end date (rocks) or target year (aims)", () => {
    const fs = collectForecasts(
      [rock(1, { resolved_at: "2027-01-03T10:00:00Z" }), rock(2, {})],
      [aim(1, { resolved_at: null, target_year: 2030 }), aim(2, { resolved_at: null, target_year: null })]
    );
    expect(fs.map((f) => f.year)).toEqual([2027, 2026, 2030]); // undated aim skipped
  });

  it("scores per year", () => {
    const fs = collectForecasts(
      [rock(1, { forecast_p: 1 }), rock(2, { forecast_p: 0, end_date: "2027-02-02" })],
      []
    );
    expect(byYear(fs)).toEqual([
      { year: 2026, n: 1, brier: 0 },
      { year: 2027, n: 1, brier: 1 },
    ]);
  });
});

describe("resolutionPatch", () => {
  const now = "2026-11-29T08:00:00Z";
  it("stamps on resolving, clears on reopening, ignores the rest", () => {
    expect(resolutionPatch("planned", "done", now)).toEqual({ resolved_at: now });
    expect(resolutionPatch("open", "dropped", now)).toEqual({ resolved_at: now });
    expect(resolutionPatch("done", "planned", now)).toEqual({ resolved_at: null });
    expect(resolutionPatch("done", "dropped", now)).toEqual({});
    expect(resolutionPatch("planned", undefined, now)).toEqual({});
    expect(resolutionPatch("done", "done", now)).toEqual({});
  });
});

describe("forecastLocked", () => {
  it("locks changes once resolved unless the same write reopens", () => {
    expect(forecastLocked({ status: "done", forecast_p: "0.700" }, { forecast_p: 0.5 })).toBe(true);
    expect(forecastLocked({ status: "done", forecast_p: "0.700" }, { forecast_p: 0.7 })).toBe(false);
    expect(forecastLocked({ status: "done", forecast_p: null }, { forecast_p: 0.5 })).toBe(true);
    expect(forecastLocked({ status: "done", forecast_p: 0.7 }, { forecast_p: 0.5, status: "planned" })).toBe(false);
    expect(forecastLocked({ status: "planned", forecast_p: 0.7 }, { forecast_p: 0.2 })).toBe(false);
    expect(forecastLocked({ status: "planned", forecast_p: 0.7 }, { forecast_p: 0.2, status: "done" })).toBe(false);
    expect(forecastLocked({ status: "done", forecast_p: 0.7 }, { title: "x" } as never)).toBe(false);
  });
});

describe("parseForecast", () => {
  it("accepts 0–1 and clears with null/blank", () => {
    expect(parseForecast(0.7)).toEqual({ ok: true, value: 0.7 });
    expect(parseForecast("0.3333")).toEqual({ ok: true, value: 0.333 });
    expect(parseForecast(null)).toEqual({ ok: true, value: null });
    expect(parseForecast("")).toEqual({ ok: true, value: null });
    expect(parseForecast(1.2).ok).toBe(false);
    expect(parseForecast(-0.1).ok).toBe(false);
    expect(parseForecast("70%").ok).toBe(false);
  });
});
