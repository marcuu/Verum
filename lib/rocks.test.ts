import { describe, it, expect } from "vitest";
import { normaliseRock, parseRockInput } from "@/lib/rocks";

describe("parseRockInput", () => {
  it("accepts a minimal rock, leaving defaults to the table", () => {
    expect(parseRockInput({ title: " Lakes ", start_date: "2027-05-01", end_date: "2027-05-03" })).toEqual({
      ok: true,
      value: { title: "Lakes", start_date: "2027-05-01", end_date: "2027-05-03" },
    });
  });

  it("validates enums, dates and range", () => {
    const base = { title: "x", start_date: "2027-05-01", end_date: "2027-05-03" };
    expect(parseRockInput({ ...base, category: "travel" }).ok).toBe(false);
    expect(parseRockInput({ ...base, tier: "weekly" }).ok).toBe(false);
    expect(parseRockInput({ ...base, status: "maybe" }).ok).toBe(false);
    expect(parseRockInput({ ...base, end_date: "2027-04-30" }).ok).toBe(false);
    expect(parseRockInput({ ...base, start_date: "2027-02-29" }).ok).toBe(false);
    expect(parseRockInput({ title: "x", start_date: "2027-05-01" }).ok).toBe(false); // end required
    expect(parseRockInput({ ...base, tier: "misogi", category: "health", status: "done" }).ok).toBe(true);
  });

  it("partial updates check only what's given", () => {
    expect(parseRockInput({ status: "done" }, { partial: true })).toEqual({ ok: true, value: { status: "done" } });
    expect(parseRockInput({}, { partial: true }).ok).toBe(false);
  });
});

describe("normaliseRock", () => {
  it("turns PostgREST numeric strings into numbers", () => {
    expect(normaliseRock({ id: 1, forecast_p: "0.700" }).forecast_p).toBe(0.7);
    expect(normaliseRock({ id: 1, forecast_p: null }).forecast_p).toBeNull();
  });
});
