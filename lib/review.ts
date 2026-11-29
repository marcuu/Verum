// Annual review helpers. Pure.

import { isoDay } from "@/lib/yearPlan";
import { parseISODateUTC, toISODateUTC, addDaysUTC } from "@/lib/lifeWeeks";
import type { Rock } from "@/lib/types";

export const REVIEW_GRACE_DAYS = 15; // into January, the old year can still be reviewed

// The year whose review Today should offer, or null: all of December for
// the current year, and the first fortnight of January for the one just
// ended.
export function reviewYearFor(todayISO: string): number | null {
  const [y, m, d] = todayISO.split("-").map(Number);
  if (m === 12) return y;
  if (m === 1 && d <= REVIEW_GRACE_DAYS) return y - 1;
  return null;
}

// Rocks of the year still waiting for a verdict: planned, and already over
// (or every planned one once the year itself is over).
export function rocksToScore(rocks: Rock[], year: number, todayISO: string): Rock[] {
  return rocks.filter(
    (r) =>
      r.status === "planned" &&
      r.start_date <= `${year}-12-31` &&
      r.end_date >= `${year}-01-01` &&
      r.end_date < todayISO
  );
}

// A sensible default date for drafting a rock into a month: its first
// Saturday (rocks are mostly weekends).
export function firstSaturday(year: number, month: number): string {
  const d = parseISODateUTC(isoDay(year, month, 1));
  return toISODateUTC(addDaysUTC(d, (6 - d.getUTCDay() + 7) % 7));
}
