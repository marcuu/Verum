// Life Plan shared logic: input validation for anchors and life settings,
// settings resolution, and the kind → colour mapping. Pure and importable
// from both API routes and client components.

import { isValidDayString } from "@/lib/dates";
import { ANCHOR_KINDS } from "@/lib/types";
import type {
  AnchorInput,
  AnchorKind,
  LifeSettings,
  LifeSettingsRow,
} from "@/lib/types";

export const MAX_ANCHOR_TITLE = 80;
export const MAX_ANCHOR_PERSON = 60;
export const MIN_LIFE_YEARS = 1;
export const MAX_LIFE_YEARS = 130;

// The existing Life view's palette (previously inlined in LifeCalendar).
// Category colours for the Life Plan come from the same four accents.
export const ACCENTS = {
  amber: "#d89b48",
  rose: "#c96a74",
  sage: "#87a96b",
  blue: "#6f9ecf",
} as const;

export const MARKER_ACCENTS = (
  Object.entries(ACCENTS) as [keyof typeof ACCENTS, string][]
).map(([name, value]) => ({ name, value }));

export const ANCHOR_KIND_META: Record<
  AnchorKind,
  { label: string; accent: string; personLabel: string | null }
> = {
  birthday: { label: "Birthday", accent: ACCENTS.rose, personLabel: "Whose" },
  child_birth: { label: "Child born", accent: ACCENTS.sage, personLabel: "Child" },
  child_milestone: {
    label: "Child milestone",
    accent: ACCENTS.sage,
    personLabel: "Child",
  },
  fire: { label: "FIRE", accent: ACCENTS.amber, personLabel: null },
  pension: { label: "Pension", accent: ACCENTS.blue, personLabel: null },
  other: { label: "Other", accent: "var(--muted)", personLabel: "Person" },
};

export function isAnchorKind(v: unknown): v is AnchorKind {
  return typeof v === "string" && (ANCHOR_KINDS as readonly string[]).includes(v);
}

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

// Validates a full anchor (create) or, with `partial`, only the fields given
// (update). Trims strings; an empty `person` becomes null.
export function parseAnchorInput(
  body: unknown,
  { partial = false }: { partial?: boolean } = {}
): Result<Partial<AnchorInput>> {
  if (!body || typeof body !== "object") return { ok: false, error: "body required" };
  const b = body as Record<string, unknown>;
  const out: Partial<AnchorInput> = {};

  if (!partial || "title" in b) {
    const title = typeof b.title === "string" ? b.title.trim() : "";
    if (!title) return { ok: false, error: "title required" };
    if (title.length > MAX_ANCHOR_TITLE)
      return { ok: false, error: `title must be ≤ ${MAX_ANCHOR_TITLE} characters` };
    out.title = title;
  }
  if (!partial || "date" in b) {
    if (!isValidDayString(b.date) || b.date < "1900-01-01" || b.date > "2200-12-31")
      return { ok: false, error: "date must be a valid YYYY-MM-DD" };
    out.date = b.date;
  }
  if (!partial || "kind" in b) {
    if (!isAnchorKind(b.kind)) return { ok: false, error: "unknown kind" };
    out.kind = b.kind;
  }
  if (!partial || "person" in b) {
    if (b.person != null && typeof b.person !== "string")
      return { ok: false, error: "person must be text" };
    const person = typeof b.person === "string" ? b.person.trim() : "";
    if (person.length > MAX_ANCHOR_PERSON)
      return { ok: false, error: `person must be ≤ ${MAX_ANCHOR_PERSON} characters` };
    out.person = person || null;
  }
  if (partial && Object.keys(out).length === 0)
    return { ok: false, error: "nothing to update" };
  return { ok: true, value: out };
}

// Life settings PUT body: each field may be a value or null (clear it).
export function parseLifeSettingsInput(
  body: unknown,
  todayISO: string
): Result<Partial<LifeSettingsRow>> {
  if (!body || typeof body !== "object") return { ok: false, error: "body required" };
  const b = body as Record<string, unknown>;
  const out: Partial<LifeSettingsRow> = {};

  if ("dob" in b) {
    if (b.dob === null || b.dob === "") out.dob = null;
    else if (!isValidDayString(b.dob) || b.dob < "1900-01-01" || b.dob > todayISO)
      return { ok: false, error: "dob must be a valid past YYYY-MM-DD" };
    else out.dob = b.dob;
  }
  if ("life_years" in b) {
    if (b.life_years === null || b.life_years === "") out.life_years = null;
    else {
      const n = Number(b.life_years);
      if (!Number.isInteger(n) || n < MIN_LIFE_YEARS || n > MAX_LIFE_YEARS)
        return {
          ok: false,
          error: `life_years must be an integer ${MIN_LIFE_YEARS}–${MAX_LIFE_YEARS}`,
        };
      out.life_years = n;
    }
  }
  if (Object.keys(out).length === 0) return { ok: false, error: "nothing to update" };
  return { ok: true, value: out };
}

// Pre-Life-Plan fallbacks, unchanged so the existing Life view renders as it
// did before settings existed. Owner-entered settings take precedence.
export const LEGACY_DOB = "1993-12-19";
export const LEGACY_LIFE_YEARS = 108;

export function resolveLifeSettings(
  stored: LifeSettingsRow | null,
  env: { dob?: string; lifeYears?: string } = {}
): LifeSettings {
  const envYears = Number.parseInt(env.lifeYears ?? "", 10);
  const row: LifeSettingsRow = {
    dob: stored?.dob ?? null,
    life_years: stored?.life_years ?? null,
    updated_at: stored?.updated_at,
  };
  return {
    dob:
      row.dob ??
      (isValidDayString(env.dob) ? env.dob : undefined) ??
      LEGACY_DOB,
    life_years:
      row.life_years ??
      (Number.isInteger(envYears) && envYears > 0 ? envYears : LEGACY_LIFE_YEARS),
    stored: row,
  };
}
