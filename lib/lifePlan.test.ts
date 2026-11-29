import { describe, it, expect } from "vitest";
import {
  LEGACY_DOB,
  LEGACY_LIFE_YEARS,
  parseAnchorInput,
  parseLifeSettingsInput,
  resolveLifeSettings,
} from "@/lib/lifePlan";

describe("parseAnchorInput", () => {
  it("accepts and normalises a full anchor", () => {
    expect(
      parseAnchorInput({ title: "  FIRE  ", date: "2040-06-01", kind: "fire", person: "  " })
    ).toEqual({
      ok: true,
      value: { title: "FIRE", date: "2040-06-01", kind: "fire", person: null },
    });
  });

  it("rejects bad titles, dates and kinds", () => {
    expect(parseAnchorInput({ title: "", date: "2040-06-01", kind: "fire" }).ok).toBe(false);
    expect(parseAnchorInput({ title: "x".repeat(81), date: "2040-06-01", kind: "fire" }).ok).toBe(false);
    expect(parseAnchorInput({ title: "x", date: "2040-02-30", kind: "fire" }).ok).toBe(false);
    expect(parseAnchorInput({ title: "x", date: "2040-06-01", kind: "holiday" }).ok).toBe(false);
    expect(parseAnchorInput({ title: "x", date: "2040-06-01", kind: "other", person: 3 }).ok).toBe(false);
    expect(parseAnchorInput(null).ok).toBe(false);
  });

  it("partial updates validate only the fields given", () => {
    expect(parseAnchorInput({ title: "Renamed" }, { partial: true })).toEqual({
      ok: true,
      value: { title: "Renamed" },
    });
    expect(parseAnchorInput({}, { partial: true }).ok).toBe(false);
    expect(parseAnchorInput({ date: "nope" }, { partial: true }).ok).toBe(false);
  });
});

describe("parseLifeSettingsInput", () => {
  const today = "2026-11-29";
  it("accepts values and nulls", () => {
    expect(parseLifeSettingsInput({ dob: "1990-05-01", life_years: "90" }, today)).toEqual({
      ok: true,
      value: { dob: "1990-05-01", life_years: 90 },
    });
    expect(parseLifeSettingsInput({ dob: null, life_years: "" }, today)).toEqual({
      ok: true,
      value: { dob: null, life_years: null },
    });
  });

  it("rejects future DOBs and out-of-range horizons", () => {
    expect(parseLifeSettingsInput({ dob: "2027-01-01" }, today).ok).toBe(false);
    expect(parseLifeSettingsInput({ life_years: 0 }, today).ok).toBe(false);
    expect(parseLifeSettingsInput({ life_years: 131 }, today).ok).toBe(false);
    expect(parseLifeSettingsInput({ life_years: 90.5 }, today).ok).toBe(false);
    expect(parseLifeSettingsInput({}, today).ok).toBe(false);
  });
});

describe("resolveLifeSettings", () => {
  it("prefers stored values, then env, then the legacy defaults", () => {
    expect(resolveLifeSettings({ dob: "1990-05-01", life_years: 90 }, { dob: "1980-01-01", lifeYears: "100" }))
      .toMatchObject({ dob: "1990-05-01", life_years: 90 });
    expect(resolveLifeSettings(null, { dob: "1980-01-01", lifeYears: "100" }))
      .toMatchObject({ dob: "1980-01-01", life_years: 100 });
    expect(resolveLifeSettings(null, { dob: "garbage", lifeYears: "x" }))
      .toMatchObject({ dob: LEGACY_DOB, life_years: LEGACY_LIFE_YEARS });
  });
});
