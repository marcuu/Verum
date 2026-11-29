// Forecast scoring for the Life Plan. Pure.
//
// A forecast is a probability (0–1) attached to a rock or an aim before it
// resolves. It resolves when status becomes done (outcome 1) or dropped
// (outcome 0). Calibration compares the two:
//   • Brier score: mean of (p − outcome)²; 0 is perfect, 0.25 is a coin flip
//     at 50% every time, 1 is confidently wrong every time.
//   • Reliability: forecasts grouped into probability bins; a well-calibrated
//     forecaster's 70% bin comes true ~70% of the time.
// A forecast's year is the year it resolved (rocks: end_date when no
// resolved_at; aims: resolved_at, else target_year).

import type { Aim, Rock } from "@/lib/types";

export type ScoredForecast = {
  kind: "rock" | "aim";
  id: number;
  title: string;
  p: number;
  outcome: 0 | 1;
  year: number;
};

const resolvedYear = (resolvedAt: string | null | undefined, fallback: number | null): number | null =>
  resolvedAt ? Number(resolvedAt.slice(0, 4)) : fallback;

export function collectForecasts(
  rocks: (Rock & { resolved_at?: string | null })[],
  aims: (Aim & { resolved_at?: string | null })[]
): ScoredForecast[] {
  const out: ScoredForecast[] = [];
  for (const r of rocks) {
    if (r.forecast_p === null || r.status === "planned") continue;
    const year = resolvedYear(r.resolved_at, Number(r.end_date.slice(0, 4)));
    if (year === null) continue;
    out.push({ kind: "rock", id: r.id, title: r.title, p: r.forecast_p, outcome: r.status === "done" ? 1 : 0, year });
  }
  for (const a of aims) {
    if (a.forecast_p === null || a.status === "open") continue;
    const year = resolvedYear(a.resolved_at, a.target_year);
    if (year === null) continue;
    out.push({ kind: "aim", id: a.id, title: a.title, p: a.forecast_p, outcome: a.status === "done" ? 1 : 0, year });
  }
  return out;
}

export function brierScore(fs: Pick<ScoredForecast, "p" | "outcome">[]): number | null {
  if (fs.length === 0) return null;
  return fs.reduce((s, f) => s + (f.p - f.outcome) ** 2, 0) / fs.length;
}

export type ReliabilityBin = {
  lo: number;
  hi: number;
  n: number;
  meanP: number | null; // mean forecast in the bin
  observed: number | null; // share that came true
};

// Equal-width bins over [0, 1]; p = 1 falls in the top bin.
export function reliabilityBins(
  fs: Pick<ScoredForecast, "p" | "outcome">[],
  bins = 10
): ReliabilityBin[] {
  const out: ReliabilityBin[] = Array.from({ length: bins }, (_, i) => ({
    lo: i / bins,
    hi: (i + 1) / bins,
    n: 0,
    meanP: null,
    observed: null,
  }));
  const sums = out.map(() => ({ p: 0, o: 0 }));
  for (const f of fs) {
    const i = Math.min(bins - 1, Math.floor(f.p * bins));
    out[i].n++;
    sums[i].p += f.p;
    sums[i].o += f.outcome;
  }
  return out.map((b, i) =>
    b.n ? { ...b, meanP: sums[i].p / b.n, observed: sums[i].o / b.n } : b
  );
}

export function byYear(fs: ScoredForecast[]): { year: number; n: number; brier: number }[] {
  const years = [...new Set(fs.map((f) => f.year))].sort((a, b) => a - b);
  return years.map((year) => {
    const ys = fs.filter((f) => f.year === year);
    return { year, n: ys.length, brier: brierScore(ys)! };
  });
}

// resolved_at bookkeeping for a status change: set on entering a resolved
// state, cleared on leaving it, untouched otherwise.
export function resolutionPatch(
  prev: string | undefined,
  next: string | undefined,
  nowISO: string
): { resolved_at?: string | null } {
  if (next === undefined || next === prev) return {};
  const resolved = (s?: string) => s === "done" || s === "dropped";
  if (resolved(next) && !resolved(prev)) return { resolved_at: nowISO };
  if (!resolved(next) && resolved(prev)) return { resolved_at: null };
  return {};
}

// Parse a forecast from a request body: number or numeric string in [0, 1],
// or null/"" to clear. undefined when absent.
export function parseForecast(v: unknown): { ok: true; value: number | null } | { ok: false } {
  if (v === null || v === "") return { ok: true, value: null };
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > 1) return { ok: false };
  return { ok: true, value: Math.round(n * 1000) / 1000 };
}

const isResolved = (s?: string | null) => s === "done" || s === "dropped";

// A forecast is a prediction: once its subject has resolved, changing it
// would rewrite history. Editing is allowed again only if the same write
// reopens the subject (status back to planned/open).
export function forecastLocked(
  current: { status: string; forecast_p: number | string | null },
  patch: { status?: string; forecast_p?: number | null }
): boolean {
  if (!("forecast_p" in patch) || patch.forecast_p === undefined) return false;
  const stored = current.forecast_p === null ? null : Number(current.forecast_p);
  if (patch.forecast_p === stored) return false;
  const after = patch.status ?? current.status;
  return isResolved(current.status) && isResolved(after);
}
