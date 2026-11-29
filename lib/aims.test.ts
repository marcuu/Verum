import { describe, it, expect } from "vitest";
import { normaliseAim, parseAimInput } from "@/lib/aims";
import { parseRockInput } from "@/lib/rocks";

describe("parseAimInput", () => {
  it("accepts an aim with optional links", () => {
    expect(parseAimInput({ title: " Alps ", chapter_id: "3", target_year: "2030", category: "adventure" })).toEqual({
      ok: true,
      value: { title: "Alps", chapter_id: 3, target_year: 2030, category: "adventure" },
    });
    expect(parseAimInput({ title: "x", chapter_id: null, target_year: "" })).toEqual({
      ok: true,
      value: { title: "x", chapter_id: null, target_year: null },
    });
  });

  it("rejects bad ids, years, enums", () => {
    expect(parseAimInput({ title: "x", chapter_id: -1 }).ok).toBe(false);
    expect(parseAimInput({ title: "x", target_year: 1800 }).ok).toBe(false);
    expect(parseAimInput({ title: "x", status: "abandoned" }).ok).toBe(false);
    expect(parseAimInput({ title: "x", category: "travel" }).ok).toBe(false);
    expect(parseAimInput({ title: "" }).ok).toBe(false);
    expect(parseAimInput({}, { partial: true }).ok).toBe(false);
  });

  it("normalises numeric forecasts", () => {
    expect(normaliseAim({ id: 1, forecast_p: "0.9" }).forecast_p).toBe(0.9);
  });
});

describe("parseRockInput — phase 4 fields", () => {
  it("accepts aim links and prompt answers, blanks become null", () => {
    expect(parseRockInput({ aim_id: 4, intent: " see the sunrise ", reflection: "" }, { partial: true })).toEqual({
      ok: true,
      value: { aim_id: 4, intent: "see the sunrise", reflection: null },
    });
    expect(parseRockInput({ aim_id: null }, { partial: true })).toEqual({ ok: true, value: { aim_id: null } });
  });

  it("rejects bad aim ids and oversized answers", () => {
    expect(parseRockInput({ aim_id: 0 }, { partial: true }).ok).toBe(false);
    expect(parseRockInput({ intent: "x".repeat(2001) }, { partial: true }).ok).toBe(false);
    expect(parseRockInput({ reflection: 3 }, { partial: true }).ok).toBe(false);
  });
});
