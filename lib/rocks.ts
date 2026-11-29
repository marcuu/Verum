// Rocks: validation, category/tier metadata and colours. Pure; shared by
// the API routes and the Year view.

import { isValidDayString } from "@/lib/dates";
import { ACCENTS } from "@/lib/lifePlan";
import { ROCK_CATEGORIES, ROCK_STATUSES, ROCK_TIERS } from "@/lib/types";
import type { Rock, RockCategory, RockInput, RockStatus, RockTier } from "@/lib/types";

export const MAX_ROCK_TITLE = 80;

export const ROCK_CATEGORY_META: Record<RockCategory, { label: string; accent: string }> = {
  adventure: { label: "Adventure", accent: ACCENTS.amber },
  family: { label: "Family", accent: ACCENTS.rose },
  health: { label: "Health", accent: ACCENTS.sage },
  work: { label: "Work", accent: ACCENTS.blue },
  other: { label: "Other", accent: "#8a8a8a" },
};

export const ROCK_TIER_META: Record<RockTier, { label: string; hint: string }> = {
  misogi: { label: "Misogi", hint: "The one big, hard thing this year" },
  monthly: { label: "Monthly", hint: "This month's adventure" },
  other: { label: "Other", hint: "Anything else worth booking first" },
};

export const ROCK_STATUS_LABEL: Record<RockStatus, string> = {
  planned: "Planned",
  done: "Done",
  dropped: "Dropped",
};

const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (list as readonly string[]).includes(v);

const inRange = (d: string) => d >= "1900-01-01" && d <= "2200-12-31";

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

// Full rock (create) or, with `partial`, only the fields given (update).
// Missing category/tier/status on create take the table defaults.
export function parseRockInput(
  body: unknown,
  { partial = false }: { partial?: boolean } = {}
): Result<Partial<RockInput>> {
  if (!body || typeof body !== "object") return { ok: false, error: "body required" };
  const b = body as Record<string, unknown>;
  const out: Partial<RockInput> = {};

  if (!partial || "title" in b) {
    const title = typeof b.title === "string" ? b.title.trim() : "";
    if (!title) return { ok: false, error: "title required" };
    if (title.length > MAX_ROCK_TITLE)
      return { ok: false, error: `title must be ≤ ${MAX_ROCK_TITLE} characters` };
    out.title = title;
  }
  for (const key of ["start_date", "end_date"] as const) {
    if (!partial || key in b) {
      const v = b[key];
      if (!isValidDayString(v) || !inRange(v))
        return { ok: false, error: `${key} must be a valid YYYY-MM-DD` };
      out[key] = v;
    }
  }
  if ("category" in b) {
    if (!oneOf(ROCK_CATEGORIES, b.category)) return { ok: false, error: "unknown category" };
    out.category = b.category;
  }
  if ("tier" in b) {
    if (!oneOf(ROCK_TIERS, b.tier)) return { ok: false, error: "unknown tier" };
    out.tier = b.tier;
  }
  if ("status" in b) {
    if (!oneOf(ROCK_STATUSES, b.status)) return { ok: false, error: "unknown status" };
    out.status = b.status;
  }
  if (out.start_date && out.end_date && out.end_date < out.start_date)
    return { ok: false, error: "end_date must be on or after start_date" };
  if (partial && Object.keys(out).length === 0)
    return { ok: false, error: "nothing to update" };
  return { ok: true, value: out };
}

// PostgREST serialises numeric as a string; give clients a number.
export function normaliseRock(row: Record<string, unknown>): Rock {
  const p = row.forecast_p;
  return { ...(row as Rock), forecast_p: p === null || p === undefined ? null : Number(p) };
}
