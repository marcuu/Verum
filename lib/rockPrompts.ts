// The Life Plan's two auto-prompts and its second streak. Pure.
//
// Prompts (shown on Today, answered onto the rock itself):
//   • before — from 7 days before a rock starts until the day before:
//     "What do you want from this?" (until `intent` is answered)
//   • after — from the day after a rock ends for 7 days:
//     "What actually happened?" (until `reflection` is answered)
// Dropped rocks never prompt; a rock already marked done skips "before".
//
// Adventure streak: consecutive calendar months that each contain a done
// `adventure` rock (a rock counts for every month it touches). Like the
// writing streak's "alive until end of day", the current month may still be
// empty without breaking the run — it simply doesn't count yet.

import { addDaysUTC, daysBetween, parseISODateUTC, toISODateUTC } from "@/lib/lifeWeeks";
import type { Rock } from "@/lib/types";

export const PROMPT_LEAD_DAYS = 7;
export const PROMPT_FOLLOW_DAYS = 7;

export type RockPrompt = {
  rock: Rock;
  kind: "before" | "after";
  days: number; // days until start (before) / since end (after), ≥ 1
};

export function rockPrompts(rocks: Rock[], todayISO: string): RockPrompt[] {
  const today = parseISODateUTC(todayISO);
  const out: RockPrompt[] = [];
  for (const rock of rocks) {
    if (rock.status === "dropped") continue;
    const untilStart = daysBetween(today, parseISODateUTC(rock.start_date));
    const sinceEnd = daysBetween(parseISODateUTC(rock.end_date), today);
    if (
      rock.status === "planned" &&
      !rock.intent &&
      untilStart >= 1 &&
      untilStart <= PROMPT_LEAD_DAYS
    ) {
      out.push({ rock, kind: "before", days: untilStart });
    } else if (!rock.reflection && sinceEnd >= 1 && sinceEnd <= PROMPT_FOLLOW_DAYS) {
      out.push({ rock, kind: "after", days: sinceEnd });
    }
  }
  // Most urgent first: "after" prompts fade, "before" prompts get closer.
  return out.sort((a, b) =>
    a.kind === b.kind ? (a.kind === "after" ? b.days - a.days : a.days - b.days) : a.kind === "after" ? -1 : 1
  );
}

// Window of rocks the Today tab needs for prompts and streak.
export function promptWindow(todayISO: string, lookbackMonths = 24): { from: string; to: string } {
  const t = parseISODateUTC(todayISO);
  const from = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - lookbackMonths, 1));
  return { from: toISODateUTC(from), to: toISODateUTC(addDaysUTC(t, PROMPT_LEAD_DAYS)) };
}

const monthKey = (y: number, m: number) => y * 12 + m;

export type AdventureStreak = { current: number; best: number; thisMonth: boolean };

export function adventureStreak(rocks: Rock[], todayISO: string): AdventureStreak {
  const months = new Set<number>();
  for (const r of rocks) {
    if (r.category !== "adventure" || r.status !== "done") continue;
    const s = parseISODateUTC(r.start_date);
    const e = parseISODateUTC(r.end_date);
    for (let k = monthKey(s.getUTCFullYear(), s.getUTCMonth()); k <= monthKey(e.getUTCFullYear(), e.getUTCMonth()); k++) {
      months.add(k);
    }
  }
  const t = parseISODateUTC(todayISO);
  const now = monthKey(t.getUTCFullYear(), t.getUTCMonth());
  const thisMonth = months.has(now);

  let current = 0;
  for (let k = thisMonth ? now : now - 1; months.has(k); k--) current++;

  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const k of [...months].sort((a, b) => a - b)) {
    run = prev !== null && k === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return { current, best, thisMonth };
}

// Rocks a journal day could plausibly belong to: touching the day, or ended
// within the follow-up window before it (writing up a trip afterwards).
export function linkableRocks(rocks: Rock[], dayISO: string): Rock[] {
  const day = parseISODateUTC(dayISO);
  return rocks.filter((r) => {
    if (r.status === "dropped") return false;
    const sinceEnd = daysBetween(parseISODateUTC(r.end_date), day);
    return r.start_date <= dayISO && sinceEnd <= PROMPT_FOLLOW_DAYS;
  });
}
