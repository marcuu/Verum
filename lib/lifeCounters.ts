// "Remaining" counters for the Life Plan: how many summers, Christmases,
// weeks and weekends are left before each anchor. Pure date maths on
// date-only ISO strings (UTC arithmetic, exact for date-only values) so it
// runs identically in the browser, on the server and in tests.
//
// Conventions (kept deliberately simple and documented here, because every
// one of them is a judgment call):
//   • Summer of year Y is 1 June – 31 August (meteorological, northern
//     hemisphere). A summer "is left" while it has not ended: the current
//     summer still counts until 31 August.
//   • A child is "at home" for summer Y if they are born by 31 August of Y
//     and have not yet turned 18 on 1 June of Y. A child not yet born simply
//     starts counting from the summer of their birth year.
//   • A Christmas (25 December) is "left" before an anchor if it falls on or
//     after today and strictly before the anchor date.
//   • A weekend is identified by its Saturday. It is "left" if its Sunday is
//     today or later (so the weekend you're in counts) and its Saturday falls
//     before the anchor date.
//   • An anchor in the past (or today) yields zero, flagged `past`.

import {
  addDaysUTC,
  addYearsUTC,
  daysBetween,
  parseISODateUTC,
} from "@/lib/lifeWeeks";
import type { Anchor } from "@/lib/types";

export const LEAVE_HOME_AGE = 18;

const SUMMER_START = { month: 5, day: 1 }; // 1 June (0-based month)
const SUMMER_END = { month: 7, day: 31 }; // 31 August

function utc(y: number, m: number, d: number): Date {
  return new Date(Date.UTC(y, m, d));
}

// The years whose summer this child is still at home for, from today on.
export function summersAtHome(
  birthISO: string,
  todayISO: string,
  leaveAge = LEAVE_HOME_AGE
): number[] {
  const birth = parseISODateUTC(birthISO);
  const today = parseISODateUTC(todayISO);
  const leaves = addYearsUTC(birth, leaveAge); // the 18th birthday

  const years: number[] = [];
  const firstYear = Math.max(today.getUTCFullYear(), birth.getUTCFullYear());
  const lastYear = leaves.getUTCFullYear();
  for (let y = firstYear; y <= lastYear; y++) {
    const start = utc(y, SUMMER_START.month, SUMMER_START.day);
    const end = utc(y, SUMMER_END.month, SUMMER_END.day);
    if (end < today) continue; // this summer is over
    if (birth > end) continue; // not born yet that summer
    if (leaves <= start) continue; // already 18 when summer starts
    years.push(y);
  }
  return years;
}

// Summers left with every child at home at once. null when there are no
// children (the counter is meaningless rather than zero).
export function summersWithAll(
  birthISOs: string[],
  todayISO: string,
  leaveAge = LEAVE_HOME_AGE
): number[] | null {
  if (birthISOs.length === 0) return null;
  const sets = birthISOs.map(
    (b) => new Set(summersAtHome(b, todayISO, leaveAge))
  );
  const [first, ...rest] = sets;
  return [...first].filter((y) => rest.every((s) => s.has(y)));
}

export function christmasesUntil(targetISO: string, todayISO: string): number {
  const target = parseISODateUTC(targetISO);
  const today = parseISODateUTC(todayISO);
  if (target <= today) return 0;
  let n = 0;
  for (let y = today.getUTCFullYear(); y <= target.getUTCFullYear(); y++) {
    const xmas = utc(y, 11, 25);
    if (xmas >= today && xmas < target) n++;
  }
  return n;
}

// Whole weeks between today and the anchor.
export function weeksUntil(targetISO: string, todayISO: string): number {
  const days = daysBetween(parseISODateUTC(todayISO), parseISODateUTC(targetISO));
  return days > 0 ? Math.floor(days / 7) : 0;
}

export function weekendsUntil(targetISO: string, todayISO: string): number {
  const target = parseISODateUTC(targetISO);
  const today = parseISODateUTC(todayISO);
  if (target <= today) return 0;
  // Saturday of the weekend we're in or the next one: on Sunday, yesterday.
  const wd = today.getUTCDay(); // 0 Sun … 6 Sat
  let sat = wd === 0 ? addDaysUTC(today, -1) : addDaysUTC(today, 6 - wd);
  let n = 0;
  while (sat < target) {
    n++;
    sat = addDaysUTC(sat, 7);
  }
  return n;
}

export function isPast(targetISO: string, todayISO: string): boolean {
  return targetISO <= todayISO;
}

// ---- panel model ----

export type ChildSummers = {
  anchorId: number;
  name: string;
  birth: string;
  unborn: boolean;
  summers: number;
  lastSummer: number | null;
};

export type AnchorCountdown = {
  anchorId: number;
  title: string;
  kind: Anchor["kind"];
  date: string;
  past: boolean;
  christmases: number;
  weeks: number;
  weekends: number;
};

export type RemainingModel = {
  children: ChildSummers[];
  allChildren: { summers: number; lastSummer: number | null } | null;
  countdowns: AnchorCountdown[]; // every anchor, soonest first
  fire: AnchorCountdown[];
  pension: AnchorCountdown[];
};

function childName(a: Anchor): string {
  return a.person?.trim() || a.title;
}

export function buildRemaining(anchors: Anchor[], todayISO: string): RemainingModel {
  const births = anchors
    .filter((a) => a.kind === "child_birth")
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  const children: ChildSummers[] = births.map((a) => {
    const years = summersAtHome(a.date, todayISO);
    return {
      anchorId: a.id,
      name: childName(a),
      birth: a.date,
      unborn: a.date > todayISO,
      summers: years.length,
      lastSummer: years.length ? years[years.length - 1] : null,
    };
  });

  const all = summersWithAll(
    births.map((a) => a.date),
    todayISO
  );
  const allChildren =
    all === null || births.length < 2
      ? null
      : { summers: all.length, lastSummer: all.length ? all[all.length - 1] : null };

  const countdowns: AnchorCountdown[] = [...anchors]
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((a) => ({
      anchorId: a.id,
      title: a.title,
      kind: a.kind,
      date: a.date,
      past: isPast(a.date, todayISO),
      christmases: christmasesUntil(a.date, todayISO),
      weeks: weeksUntil(a.date, todayISO),
      weekends: weekendsUntil(a.date, todayISO),
    }));

  return {
    children,
    allChildren,
    countdowns,
    fire: countdowns.filter((c) => c.kind === "fire"),
    pension: countdowns.filter((c) => c.kind === "pension"),
  };
}

// Absolute life-week index of a date (weeks since the Monday of the DOB
// week — the index life markers use), or null if it falls before birth.
export function lifeWeekIndex(dateISO: string, dobISO: string): number | null {
  const monday = (d: Date) => addDaysUTC(d, -((d.getUTCDay() + 6) % 7));
  const idx = Math.floor(
    daysBetween(monday(parseISODateUTC(dobISO)), monday(parseISODateUTC(dateISO))) / 7
  );
  return idx >= 0 ? idx : null;
}
