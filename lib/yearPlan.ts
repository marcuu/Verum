// The Year view's calendar maths: a calendar year laid out as 12 month rows
// × 31 day columns, rocks packed into lanes, and the weekend accounting the
// header shows. Pure, date-only ISO strings, UTC arithmetic.

import { addDaysUTC, parseISODateUTC, toISODateUTC } from "@/lib/lifeWeeks";
import type { Rock } from "@/lib/types";

export const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

export const MIN_YEAR = 1900;
export const MAX_YEAR = 2200;

export function isValidYear(y: number): boolean {
  return Number.isInteger(y) && y >= MIN_YEAR && y <= MAX_YEAR;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function isoDay(year: number, month: number, day: number): string {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

export function isWeekendISO(day: string): boolean {
  const wd = parseISODateUTC(day).getUTCDay();
  return wd === 0 || wd === 6;
}

// Rocks that count: dropped rocks don't book anything.
export function activeRocks<T extends Pick<Rock, "status">>(rocks: T[]): T[] {
  return rocks.filter((r) => r.status !== "dropped");
}

// A rock's span within one month row: 1-based start/end day columns.
export type MonthSpan<T> = { rock: T; from: number; to: number; lane: number };

// Clip each rock to the month and pack overlapping spans into lanes
// (greedy, longest-running first), so concurrent rocks stack, not collide.
export function monthSpans<T extends Pick<Rock, "start_date" | "end_date">>(
  rocks: T[],
  year: number,
  month: number
): { spans: MonthSpan<T>[]; lanes: number } {
  const first = isoDay(year, month, 1);
  const last = isoDay(year, month, daysInMonth(year, month));
  const clipped = rocks
    .filter((r) => r.start_date <= last && r.end_date >= first)
    .map((rock) => ({
      rock,
      from: rock.start_date < first ? 1 : Number(rock.start_date.slice(8)),
      to: rock.end_date > last ? daysInMonth(year, month) : Number(rock.end_date.slice(8)),
    }))
    .sort((a, b) => a.from - b.from || b.to - a.to);

  const laneEnds: number[] = [];
  const spans = clipped.map((s) => {
    let lane = laneEnds.findIndex((end) => end < s.from);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(s.to);
    } else {
      laneEnds[lane] = s.to;
    }
    return { ...s, lane };
  });
  return { spans, lanes: laneEnds.length };
}

// Weekends of a calendar year, each identified by its Saturday (a weekend
// belongs to the year its Saturday falls in).
export function weekendsOfYear(year: number): { sat: string; sun: string }[] {
  const out: { sat: string; sun: string }[] = [];
  let d = parseISODateUTC(`${year}-01-01`);
  d = addDaysUTC(d, (6 - d.getUTCDay() + 7) % 7);
  while (d.getUTCFullYear() === year) {
    out.push({ sat: toISODateUTC(d), sun: toISODateUTC(addDaysUTC(d, 1)) });
    d = addDaysUTC(d, 7);
  }
  return out;
}

export type WeekendStats = {
  total: number;
  booked: number; // a non-dropped rock touches the Saturday or Sunday
  left: number; // still to come (Sunday ≥ today) and unbooked
  passedUnplanned: number; // over (Sunday < today) and never booked
};

// Invariant: booked + left + passedUnplanned === total.
export function weekendStats(
  year: number,
  rocks: Pick<Rock, "start_date" | "end_date" | "status">[],
  todayISO: string
): WeekendStats {
  const active = activeRocks(rocks);
  const touches = (day: string) =>
    active.some((r) => r.start_date <= day && day <= r.end_date);
  const stats: WeekendStats = { total: 0, booked: 0, left: 0, passedUnplanned: 0 };
  for (const w of weekendsOfYear(year)) {
    stats.total++;
    if (touches(w.sat) || touches(w.sun)) stats.booked++;
    else if (w.sun >= todayISO) stats.left++;
    else stats.passedUnplanned++;
  }
  return stats;
}

// Months (0-based) with no non-dropped `monthly`-tier rock touching them.
export function monthsWithoutMonthly(
  year: number,
  rocks: Pick<Rock, "start_date" | "end_date" | "status" | "tier">[]
): number[] {
  const monthly = activeRocks(rocks).filter((r) => r.tier === "monthly");
  return MONTHS.map((_, m) => m).filter((m) => {
    const first = isoDay(year, m, 1);
    const last = isoDay(year, m, daysInMonth(year, m));
    return !monthly.some((r) => r.start_date <= last && r.end_date >= first);
  });
}

// True when no non-dropped misogi touches the year.
export function lacksMisogi(
  year: number,
  rocks: Pick<Rock, "start_date" | "end_date" | "status" | "tier">[]
): boolean {
  return !activeRocks(rocks).some(
    (r) => r.tier === "misogi" && r.start_date <= `${year}-12-31` && r.end_date >= `${year}-01-01`
  );
}

// Rocks that touch a given day (for the Day view).
export function rocksOnDay<T extends Pick<Rock, "start_date" | "end_date">>(
  rocks: T[],
  day: string
): T[] {
  return rocks.filter((r) => r.start_date <= day && day <= r.end_date);
}
