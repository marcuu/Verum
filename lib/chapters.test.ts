import { describe, it, expect } from "vitest";
import {
  chapterAccents,
  chapterAt,
  chapterForWeek,
  parseChapterInput,
} from "@/lib/chapters";
import type { Chapter } from "@/lib/types";

const ch = (id: number, start_date: string, end_date: string | null): Chapter => ({
  id,
  title: `c${id}`,
  start_date,
  end_date,
  theme: null,
});

describe("parseChapterInput", () => {
  it("accepts a chapter and normalises blanks", () => {
    expect(
      parseChapterInput({ title: " Early ", start_date: "2000-01-01", end_date: "", theme: " " })
    ).toEqual({
      ok: true,
      value: { title: "Early", start_date: "2000-01-01", end_date: null, theme: null },
    });
  });

  it("rejects inverted ranges, bad dates and oversized text", () => {
    expect(parseChapterInput({ title: "x", start_date: "2001-01-01", end_date: "2000-01-01" }).ok).toBe(false);
    expect(parseChapterInput({ title: "x", start_date: "2001-02-30" }).ok).toBe(false);
    expect(parseChapterInput({ title: "", start_date: "2001-01-01" }).ok).toBe(false);
    expect(parseChapterInput({ title: "x".repeat(61), start_date: "2001-01-01" }).ok).toBe(false);
    expect(parseChapterInput({ title: "x", start_date: "2001-01-01", theme: "t".repeat(281) }).ok).toBe(false);
  });

  it("allows a one-day chapter and partial updates", () => {
    expect(parseChapterInput({ title: "x", start_date: "2001-01-01", end_date: "2001-01-01" }).ok).toBe(true);
    expect(parseChapterInput({ end_date: null }, { partial: true })).toEqual({
      ok: true,
      value: { end_date: null },
    });
    expect(parseChapterInput({}, { partial: true }).ok).toBe(false);
  });
});

describe("chapterAt", () => {
  const chapters = [ch(1, "2000-01-01", "2009-12-31"), ch(2, "2010-01-01", null), ch(3, "2015-06-01", "2016-06-01")];

  it("finds the containing chapter, inclusive at both ends", () => {
    expect(chapterAt(chapters, "2000-01-01")?.id).toBe(1);
    expect(chapterAt(chapters, "2009-12-31")?.id).toBe(1);
    expect(chapterAt(chapters, "2010-01-01")?.id).toBe(2);
  });

  it("treats a null end as ongoing and lets the latest start win overlaps", () => {
    expect(chapterAt(chapters, "2090-01-01")?.id).toBe(2);
    expect(chapterAt(chapters, "2016-01-01")?.id).toBe(3);
    expect(chapterAt(chapters, "2016-06-02")?.id).toBe(2);
  });

  it("returns null outside every chapter", () => {
    expect(chapterAt(chapters, "1999-12-31")).toBeNull();
    expect(chapterAt([], "2000-01-01")).toBeNull();
  });
});

describe("chapterForWeek", () => {
  it("assigns a straddling week by its Thursday", () => {
    const chapters = [ch(1, "2000-01-01", "2026-12-02"), ch(2, "2026-12-03", null)];
    // Week of Mon 2026-11-30: Thursday is 2026-12-03 → chapter 2.
    expect(chapterForWeek(chapters, "2026-11-30")?.id).toBe(2);
    // Week of Mon 2026-11-23: Thursday 2026-11-26 → chapter 1.
    expect(chapterForWeek(chapters, "2026-11-23")?.id).toBe(1);
  });
});

describe("chapterAccents", () => {
  it("colours chapters in start order and never repeats adjacent colours", () => {
    const m = chapterAccents([ch(2, "2010-01-01", null), ch(1, "2000-01-01", null), ch(3, "2020-01-01", null)]);
    expect(m.get(1)).not.toBe(m.get(2));
    expect(m.get(2)).not.toBe(m.get(3));
  });
});
