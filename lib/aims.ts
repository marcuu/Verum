// Aims: life goals, optionally inside a chapter. Validation and helpers.

import { ROCK_CATEGORIES, AIM_STATUSES } from "@/lib/types";
import { parseForecast } from "@/lib/forecast";
import type { Aim, AimInput } from "@/lib/types";

export const MAX_AIM_TITLE = 80;

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (list as readonly string[]).includes(v);

function optionalId(v: unknown): number | null | undefined {
  if (v === null || v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export function parseAimInput(
  body: unknown,
  { partial = false }: { partial?: boolean } = {}
): Result<Partial<AimInput>> {
  if (!body || typeof body !== "object") return { ok: false, error: "body required" };
  const b = body as Record<string, unknown>;
  const out: Partial<AimInput> = {};

  if (!partial || "title" in b) {
    const title = typeof b.title === "string" ? b.title.trim() : "";
    if (!title) return { ok: false, error: "title required" };
    if (title.length > MAX_AIM_TITLE)
      return { ok: false, error: `title must be ≤ ${MAX_AIM_TITLE} characters` };
    out.title = title;
  }
  if ("chapter_id" in b) {
    const id = optionalId(b.chapter_id);
    if (id === undefined) return { ok: false, error: "chapter_id must be a positive integer or null" };
    out.chapter_id = id;
  }
  if ("category" in b) {
    if (!oneOf(ROCK_CATEGORIES, b.category)) return { ok: false, error: "unknown category" };
    out.category = b.category;
  }
  if ("target_year" in b) {
    if (b.target_year === null || b.target_year === "") out.target_year = null;
    else {
      const y = Number(b.target_year);
      if (!Number.isInteger(y) || y < 1900 || y > 2200)
        return { ok: false, error: "target_year must be a year 1900–2200" };
      out.target_year = y;
    }
  }
  if ("forecast_p" in b) {
    const f = parseForecast(b.forecast_p);
    if (!f.ok) return { ok: false, error: "forecast_p must be a probability 0–1 or null" };
    out.forecast_p = f.value;
  }
  if ("status" in b) {
    if (!oneOf(AIM_STATUSES, b.status)) return { ok: false, error: "unknown status" };
    out.status = b.status;
  }
  if (partial && Object.keys(out).length === 0) return { ok: false, error: "nothing to update" };
  return { ok: true, value: out };
}

export function normaliseAim(row: Record<string, unknown>): Aim {
  const p = row.forecast_p;
  return { ...(row as Aim), forecast_p: p === null || p === undefined ? null : Number(p) };
}
