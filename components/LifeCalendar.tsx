"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { api, todayISO } from "@/lib/client";
import { lastClosedAge } from "@/lib/lifeWeeks";
import { lifeWeekIndex } from "@/lib/lifeCounters";
import { ANCHOR_KIND_META, MARKER_ACCENTS } from "@/lib/lifePlan";
import { chapterAccents, chapterForWeek } from "@/lib/chapters";
import type { Anchor, Chapter, Entry, LifeMarker } from "@/lib/types";

// "lived" is the original view (past weeks shaded, a dot per written week);
// "coverage" shows the record against the plan: past weeks filled only where
// something was written, future weeks carrying the chapter bands.
export type GridMode = "lived" | "coverage";

export type GridLayers = { chapters: boolean; anchors: boolean; markers: boolean };
const ALL_LAYERS: GridLayers = { chapters: true, anchors: true, markers: true };

type LifeMarkerMap = Record<string, LifeMarker>;

// ---- UTC date helpers ----
function parseISODateUTC(s: string): Date {
  const [Y, M, D] = s.split("-").map(Number);
  return new Date(Date.UTC(Y, M - 1, D));
}
function addDaysUTC(d: Date, n: number): Date {
  const c = new Date(d);
  c.setUTCDate(c.getUTCDate() + n);
  return c;
}
function addYearsUTC(d: Date, n: number): Date {
  const c = new Date(d);
  c.setUTCFullYear(c.getUTCFullYear() + n);
  return c;
}
function mondayOfUTC(d: Date): Date {
  const wd = d.getUTCDay();
  const off = (wd + 6) % 7;
  return addDaysUTC(d, -off);
}
function daysBetween(a: Date, b: Date): number {
  return Math.floor((b.getTime() - a.getTime()) / (24 * 3600 * 1000));
}

type Bin = {
  hasPast: boolean;
  isCurrent: boolean;
  hasEntry: boolean;
  weeks: number[];
  absoluteWeeks: number[];
  weekStart: Date | null;
  weekEnd: Date | null;
};

type Row = { age: number; bins: Bin[] };

/**
 * Clean-rows life calendar (ported verbatim from the original):
 * - For each age-year, compute actual week-count (52 or 53) from ISO-week Mondays.
 * - Map proportionally into exactly 52 columns via x = floor(i * 52 / nWeeks).
 * - Merge collisions in a cell; mark "double" when multiple weeks share a cell.
 * - Past/current/entry flags are ORed across merged weeks.
 */
function build(
  entries: Entry[],
  dob: string,
  years: number
): { rows: Row[]; elapsed: number; total: number } {
  const dobDate = parseISODateUTC(dob);
  const dobMonday = mondayOfUTC(dobDate);

  const entryWeeks = new Set<number>();
  for (const e of entries) {
    try {
      const m = mondayOfUTC(parseISODateUTC(e.day));
      const idx = Math.floor(daysBetween(dobMonday, m) / 7);
      if (idx >= 0) entryWeeks.add(idx);
    } catch {
      /* ignore malformed day */
    }
  }

  const todayMon = mondayOfUTC(new Date());
  const currentIdx = Math.floor(daysBetween(dobMonday, todayMon) / 7);

  let globalWeekIdx = 0;
  const rows: Row[] = [];

  for (let age = 0; age < years; age++) {
    const start = new Date(
      Date.UTC(
        dobDate.getUTCFullYear() + age,
        dobDate.getUTCMonth(),
        dobDate.getUTCDate()
      )
    );
    const end = addYearsUTC(start, 1);

    let wStart = mondayOfUTC(start);
    const wEnd = mondayOfUTC(end);

    const mondays: Date[] = [];
    while (wStart < wEnd) {
      mondays.push(new Date(wStart));
      wStart = addDaysUTC(wStart, 7);
    }

    const N = mondays.length; // 52 or 53
    const bins: Bin[] = Array.from({ length: 52 }, () => ({
      hasPast: false,
      isCurrent: false,
      hasEntry: false,
      weeks: [],
      absoluteWeeks: [],
      weekStart: null,
      weekEnd: null,
    }));

    for (let i = 0; i < N; i++) {
      const binX = Math.floor((i * 52) / N);
      const mStart = mondays[i];
      const mEnd = addDaysUTC(mStart, 6);
      const b = bins[binX];
      b.weeks.push(i);
      b.absoluteWeeks.push(globalWeekIdx + i);
      if (!b.weekStart || mStart < b.weekStart) b.weekStart = mStart;
      if (!b.weekEnd || mEnd > b.weekEnd) b.weekEnd = mEnd;
    }

    for (let x = 0; x < 52; x++) {
      const b = bins[x];
      if (b.weeks.length === 0) continue;
      for (const i of b.weeks) {
        const abs = globalWeekIdx + i;
        if (abs < currentIdx) b.hasPast = true;
        if (abs === currentIdx) b.isCurrent = true;
        if (entryWeeks.has(abs)) b.hasEntry = true;
      }
    }

    rows.push({ age, bins });
    globalWeekIdx += N;
  }

  const total = globalWeekIdx;
  const elapsed = Math.min(total, currentIdx + 1);
  return { rows, elapsed, total };
}

function markerCount(markers: LifeMarkerMap): number {
  return Object.keys(markers).length;
}

function mapMarkers(markers: LifeMarker[]): LifeMarkerMap {
  return Object.fromEntries(
    markers.map((marker) => [String(marker.week_index), marker])
  );
}

// The calendar year a week belongs to: the year of its Thursday (ISO rule).
function planYear(monday: Date): number {
  const thu = new Date(monday);
  thu.setUTCDate(thu.getUTCDate() + 3);
  return thu.getUTCFullYear();
}

function formatUTCDate(d: Date | null): string {
  return d ? d.toISOString().slice(0, 10) : "";
}

// Anchors keyed by the absolute life-week they fall in. Anchors before
// birth or beyond the horizon simply have no cell.
function mapAnchors(anchors: Anchor[], dob: string): Map<number, Anchor[]> {
  const byWeek = new Map<number, Anchor[]>();
  for (const a of anchors) {
    const idx = lifeWeekIndex(a.date, dob);
    if (idx === null) continue;
    byWeek.set(idx, [...(byWeek.get(idx) ?? []), a]);
  }
  return byWeek;
}

export default function LifeCalendar({
  entries,
  dob,
  lifeYears,
  anchors = [],
  chapters = [],
  layers = ALL_LAYERS,
  mode: modeProp,
  showControls = true,
  onPlanAt,
  onEditPlan,
}: {
  entries: Entry[];
  dob: string;
  lifeYears: number;
  anchors?: Anchor[];
  chapters?: Chapter[];
  // Which overlays to draw (the Map layout toggles these).
  layers?: GridLayers;
  // Controlled grid mode; when given, the built-in Lived/Coverage toggle hides.
  mode?: GridMode;
  // Show the remaining-weeks line, mode toggle and stats links.
  showControls?: boolean;
  // Plan from a tapped week: open an editor prefilled with that week.
  onPlanAt?: (dateISO: string, type: "anchor" | "chapter") => void;
  // Edit an anchor or chapter shown in the tapped week's card.
  onEditPlan?: (type: "anchor" | "chapter", id: number) => void;
}) {
  const { rows, elapsed, total } = useMemo(
    () => build(entries, dob, lifeYears),
    [entries, dob, lifeYears]
  );
  const anchorsByWeek = useMemo(() => mapAnchors(anchors, dob), [anchors, dob]);
  const [ownMode, setMode] = useState<GridMode>("lived");
  const mode = modeProp ?? ownMode;

  // Chapter per cell, plus the cell each chapter's band starts at (its label).
  const bands = useMemo(() => {
    const accents = chapterAccents(chapters);
    const seen = new Set<number>();
    const starts = new Map<number, { chapter: Chapter; x: number }[]>();
    const cells = rows.map(({ age, bins }) =>
      bins.map((b, x) => {
        const c = b.weekStart
          ? chapterForWeek(chapters, formatUTCDate(b.weekStart))
          : null;
        if (c && !seen.has(c.id)) {
          seen.add(c.id);
          starts.set(age, [...(starts.get(age) ?? []), { chapter: c, x }]);
        }
        return c;
      })
    );
    return { accents, cells, starts };
  }, [rows, chapters]);

  // Coverage: of the weeks lived since the first entry, how many were written.
  const coverage = useMemo(() => {
    let lived = 0;
    let written = 0;
    let started = false;
    for (const { bins } of rows) {
      for (const b of bins) {
        if (!b.hasPast && !b.isCurrent) continue;
        if (b.hasEntry) started = true;
        if (!started) continue;
        lived++;
        if (b.hasEntry) written++;
      }
    }
    return { lived, written };
  }, [rows]);
  const [markers, setMarkers] = useState<LifeMarkerMap>({});
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
  const [draftLabel, setDraftLabel] = useState("");
  const [draftAccent, setDraftAccent] = useState<string>(MARKER_ACCENTS[0].value);
  const [markerError, setMarkerError] = useState("");
  const pct = total ? ((elapsed / total) * 100).toFixed(1) : "0.0";
  const remaining = Math.max(0, total - elapsed);
  const yearsLeft = Math.round(remaining / 52);
  const closedAge = lastClosedAge(dob, todayISO());
  const selectedMarker =
    selectedWeek === null ? null : markers[String(selectedWeek)] ?? null;
  const selectedBin =
    selectedWeek === null
      ? null
      : rows
          .flatMap((row) => row.bins)
          .find((bin) => bin.absoluteWeeks.includes(selectedWeek)) ?? null;
  const selectedChapter = selectedBin?.weekStart
    ? chapterForWeek(chapters, formatUTCDate(selectedBin.weekStart))
    : null;

  useEffect(() => {
    let cancelled = false;

    api<LifeMarker[]>("/life-markers")
      .then((data) => {
        if (!cancelled) setMarkers(mapMarkers(data));
      })
      .catch(() => {
        if (!cancelled) setMarkerError("Couldn't load life markers.");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (selectedWeek === null) return;
    const marker = markers[String(selectedWeek)];
    setDraftLabel(marker?.label ?? "");
    setDraftAccent(marker?.accent ?? MARKER_ACCENTS[0].value);
  }, [markers, selectedWeek]);

  async function saveMarker() {
    if (selectedWeek === null) return;
    const label = draftLabel.trim();
    if (!label) return;
    const key = String(selectedWeek);

    setMarkerError("");
    try {
      const data = await api<{ marker: LifeMarker }>("/life-markers", {
        method: "POST",
        body: JSON.stringify({
          week_index: selectedWeek,
          label,
          accent: draftAccent,
        }),
      });
      setMarkers((prev) => ({
        ...prev,
        [key]: data.marker,
      }));
    } catch {
      setMarkerError("Couldn't save that marker.");
    }
  }

  async function removeMarker() {
    if (selectedWeek === null) return;
    const key = String(selectedWeek);

    setMarkerError("");
    try {
      await api(`/life-markers/${selectedWeek}`, { method: "DELETE" });
      setMarkers((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    } catch {
      setMarkerError("Couldn't remove that marker.");
    }
  }

  return (
    <section className="life" aria-labelledby="lifeTitle">
      <h3 id="lifeTitle">Life</h3>
      <style>{`
        @keyframes life-breathe {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
        .life .cell.current {
          animation: life-breathe 4s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .life .cell.current { animation: none; }
        }
        .life-remaining {
          color: var(--ink-2);
          font-family: var(--font-serif);
          font-style: italic;
          font-size: 1.05rem;
          margin: 0 0 0.4rem;
        }
      `}</style>
      {showControls && (<>
      <div
        className="life-remaining"
        title={`${remaining.toLocaleString()} weeks · ≈ ${yearsLeft} years remaining`}
      >
        ≈ {remaining.toLocaleString()} weeks left.
      </div>
      {modeProp === undefined && (
      <div className="life-mode" role="group" aria-label="Grid view">
        {(["lived", "coverage"] as const).map((m) => (
          <button
            aria-pressed={mode === m}
            key={m}
            onClick={() => setMode(m)}
            type="button"
          >
            {m === "lived" ? "Lived" : "Coverage"}
          </button>
        ))}
      </div>
      )}
      <div className="life-stats">
        {mode === "coverage" && coverage.lived > 0 && (
          <>
            {coverage.written} of {coverage.lived} weeks written since your first entry ·{" "}
          </>
        )}
        {elapsed} of {total} weeks lived · {pct}% · {markerCount(markers)} markers
        {" · "}
        <a className="life-review-link" href={`/plan/${todayISO().slice(0, 4)}`}>
          {todayISO().slice(0, 4)} plan
        </a>
        {" · "}
        <a className="life-review-link" href="/calibration">
          calibration
        </a>
        {closedAge !== null && (
          <>
            {" · "}
            <a className="life-review-link" href={`/year/${closedAge}`}>
              age {closedAge} in review
            </a>
          </>
        )}
      </div>
      </>)}
      {selectedWeek !== null && selectedBin && (
        <div className="marker-editor" aria-label="Life marker editor">
          <div className="marker-editor-copy">
            <strong>Week {selectedWeek + 1}</strong> · {formatUTCDate(selectedBin.weekStart)} → {formatUTCDate(selectedBin.weekEnd)}
            {selectedBin.weekStart && (
              <>
                {" · "}
                <a
                  className="life-review-link"
                  href={`/plan/${planYear(selectedBin.weekStart)}`}
                >
                  open {planYear(selectedBin.weekStart)}
                </a>
              </>
            )}
            {selectedChapter && layers.chapters && (
              <button
                type="button"
                className="anchor-chip"
                disabled={!onEditPlan}
                onClick={() => onEditPlan?.("chapter", selectedChapter.id)}
                style={{ "--anchor-accent": bands.accents.get(selectedChapter.id) } as CSSProperties}
              >
                Chapter: {selectedChapter.title}
              </button>
            )}
            {layers.anchors && selectedBin.absoluteWeeks
              .flatMap((w) => anchorsByWeek.get(w) ?? [])
              .map((a) => (
                <button
                  type="button"
                  className="anchor-chip"
                  key={a.id}
                  disabled={!onEditPlan}
                  onClick={() => onEditPlan?.("anchor", a.id)}
                  style={{ "--anchor-accent": ANCHOR_KIND_META[a.kind].accent } as CSSProperties}
                >
                  {a.title} · {a.date}
                </button>
              ))}
          </div>
          {onPlanAt && selectedBin.weekStart && (
            <div className="week-plan-actions">
              <button type="button" onClick={() => onPlanAt(formatUTCDate(selectedBin.weekStart), "anchor")}>
                + Anchor here
              </button>
              <button type="button" onClick={() => onPlanAt(formatUTCDate(selectedBin.weekStart), "chapter")}>
                + Chapter starts here
              </button>
            </div>
          )}
          <input
            type="text"
            maxLength={40}
            placeholder="Small life marker…"
            value={draftLabel}
            onChange={(e) => setDraftLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void saveMarker();
              if (e.key === "Escape") setSelectedWeek(null);
            }}
          />
          <div className="marker-actions">
            {MARKER_ACCENTS.map((accent) => (
              <button
                aria-label={`${accent.name} marker`}
                className={draftAccent === accent.value ? "selected" : ""}
                key={accent.value}
                onClick={() => setDraftAccent(accent.value)}
                style={{ "--marker-accent": accent.value } as CSSProperties}
                type="button"
              />
            ))}
            <button
              type="button"
              onClick={() => void saveMarker()}
              disabled={!draftLabel.trim()}
            >
              Pin
            </button>
            {selectedMarker && (
              <button type="button" onClick={() => void removeMarker()}>
                Remove
              </button>
            )}
          </div>
          {markerError && <div className="marker-error">{markerError}</div>}
        </div>
      )}
      <div className={mode === "coverage" ? "life-grid life-grid--coverage" : "life-grid"}>
        {rows.map(({ age, bins }) => (
          <Fragment key={age}>
          {(layers.chapters ? bands.starts.get(age) ?? [] : []).map(({ chapter, x }) => (
            <div
              className={"chapter-label" + (x >= 26 ? " chapter-label--end" : "")}
              key={chapter.id}
              style={
                {
                  "--chapter-accent": bands.accents.get(chapter.id),
                  "--chapter-x": x,
                } as CSSProperties
              }
              title={chapter.theme ?? undefined}
            >
              {chapter.title}
            </div>
          ))}
          <div className="year-line">
            <div className={"year-label" + (age % 10 === 0 ? " bold" : "")}>
              {age % 10 === 0 ? `Age ${age}` : ""}
            </div>
            {bins.map((b, x) => {
              const markerWeek = b.absoluteWeeks.find((week) => markers[String(week)]);
              const marker =
                markerWeek === undefined || !layers.markers ? null : markers[String(markerWeek)];
              const cellAnchors = b.absoluteWeeks.flatMap(
                (week) => anchorsByWeek.get(week) ?? []
              );
              const anchor = layers.anchors ? cellAnchors[0] ?? null : null;
              const chapter = layers.chapters ? bands.cells[age]?.[x] ?? null : null;
              const lived = b.hasPast || b.isCurrent;
              const cls = [
                "cell",
                b.hasPast ? "done" : "",
                b.isCurrent ? "current" : "",
                marker ? "marker" : "",
                anchor ? "anchor" : "",
                chapter ? "chapter" : "",
                mode === "coverage" && lived ? (b.hasEntry ? "written" : "unwritten") : "",
              ]
                .filter(Boolean)
                .join(" ");
              const dateTitle =
                b.weekStart && b.weekEnd
                  ? `${formatUTCDate(b.weekStart)} → ${formatUTCDate(b.weekEnd)} (Age ${age})`
                  : `Age ${age}`;
              const anchorTitle = layers.anchors && cellAnchors.length
                ? ` · ${cellAnchors.map((a) => a.title).join(", ")}`
                : "";
              const chapterTitle = chapter ? ` · ${chapter.title}` : "";
              const title =
                (marker ? `${dateTitle} · Marker: ${marker.label}` : dateTitle) +
                chapterTitle +
                anchorTitle;
              const cellStyle = {
                ...(marker ? { "--marker-accent": marker.accent } : {}),
                ...(anchor
                  ? { "--anchor-accent": ANCHOR_KIND_META[anchor.kind].accent }
                  : {}),
                ...(chapter ? { "--chapter-accent": bands.accents.get(chapter.id) } : {}),
              } as CSSProperties;
              return (
                <button
                  aria-label={
                    (marker ? `Edit marker: ${marker.label}` : `Add marker for ${dateTitle}`) +
                    anchorTitle
                  }
                  className={cls}
                  key={x}
                  onClick={() => setSelectedWeek(markerWeek ?? b.absoluteWeeks[0] ?? null)}
                  style={marker || anchor || chapter ? cellStyle : undefined}
                  title={title}
                  type="button"
                >
                  {b.hasEntry && <span className="dot" />}
                </button>
              );
            })}
          </div>
          </Fragment>
        ))}
      </div>
    </section>
  );
}
