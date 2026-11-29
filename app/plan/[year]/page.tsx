"use client";

// The Year view: one calendar year as 12 month rows × 31 day columns — the
// whole year at a glance, with the big rocks booked onto it first. Weekends
// are shaded, today is marked, days with a journal entry carry a dot, and
// every day opens its Day view.

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { api, todayISO } from "@/lib/client";
import { ROCK_CATEGORY_META, ROCK_TIER_META } from "@/lib/rocks";
import {
  MONTHS,
  activeRocks,
  daysInMonth,
  isValidYear,
  isWeekendISO,
  isoDay,
  lacksMisogi,
  monthSpans,
  monthsWithoutMonthly,
  weekendStats,
} from "@/lib/yearPlan";
import { ROCK_CATEGORIES } from "@/lib/types";
import type { Aim, Entry, Rock, RockInput } from "@/lib/types";
import RockForm, { emptyRock, rockToInput } from "@/components/RockForm";
import PrintPoster from "@/components/PrintPoster";

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const byStart = (a: Rock, b: Rock) =>
  a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : a.id - b.id;

export default function YearPlan() {
  const params = useParams<{ year: string }>();
  const year = Number(params.year);
  const valid = isValidYear(year);
  const today = todayISO();

  const [rocks, setRocks] = useState<Rock[]>([]);
  const [aims, setAims] = useState<Aim[]>([]);
  const [entryDays, setEntryDays] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    Promise.all([
      api<Rock[]>(`/rocks?from=${year}-01-01&to=${year}-12-31`),
      api<Entry[]>("/entries").catch(() => [] as Entry[]),
      api<Aim[]>("/aims").catch(() => [] as Aim[]),
    ])
      .then(([r, e, a]) => {
        if (cancelled) return;
        setRocks(r);
        setAims(a);
        setEntryDays(new Set(e.filter((x) => x.day.startsWith(`${year}-`)).map((x) => x.day)));
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [valid, year]);

  const view = useMemo(() => {
    if (!valid) return null;
    const active = activeRocks(rocks);
    return {
      months: MONTHS.map((_, m) => monthSpans(active, year, m)),
      stats: weekendStats(year, rocks, today),
      noMonthly: new Set(monthsWithoutMonthly(year, rocks)),
      noMisogi: lacksMisogi(year, rocks),
    };
  }, [valid, rocks, year, today]);

  const onCreate = useCallback(async (input: RockInput) => {
    const { rock } = await api<{ rock: Rock }>("/rocks", {
      method: "POST",
      body: JSON.stringify(input),
    });
    setRocks((prev) => [...prev, rock].sort(byStart));
  }, []);

  const onUpdate = useCallback(async (id: number, input: RockInput) => {
    const { rock } = await api<{ rock: Rock }>(`/rocks/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    setRocks((prev) => prev.map((r) => (r.id === id ? rock : r)).sort(byStart));
    setEditingId(null);
  }, []);

  const onDelete = useCallback(async (id: number) => {
    await api(`/rocks/${id}`, { method: "DELETE" });
    setRocks((prev) => prev.filter((r) => r.id !== id));
    setEditingId(null);
  }, []);

  if (!valid || !view) {
    return (
      <div className="wrap plan-year">
        <p className="empty">No such year.</p>
        <Link className="year-back" href="/?tab=life">
          <ArrowLeft size={15} aria-hidden="true" /> Life
        </Link>
      </div>
    );
  }

  const editing = rocks.find((r) => r.id === editingId) ?? null;
  const thisYear = today.startsWith(`${year}-`);
  const { stats } = view;

  return (
    <div className="wrap wrap--wide plan-year">
      <header className="year-head">
        <Link className="year-back" href="/?tab=life" aria-label="Back to Life">
          <ArrowLeft size={15} aria-hidden="true" /> Life
        </Link>
        <nav className="plan-nav" aria-label="Year">
          {isValidYear(year - 1) && (
            <Link href={`/plan/${year - 1}`} aria-label={`${year - 1}`}>
              <ChevronLeft size={16} aria-hidden="true" />
            </Link>
          )}
          <h1>{year}</h1>
          {isValidYear(year + 1) && (
            <Link href={`/plan/${year + 1}`} aria-label={`${year + 1}`}>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          )}
        </nav>
      </header>

      <h2 className="poster-title" aria-hidden="true">
        {year}
      </h2>

      <p className="plan-counter" aria-live="polite">
        {stats.total} weekends · {stats.booked} booked · {stats.left} left ·{" "}
        {stats.passedUnplanned} passed unplanned
      </p>

      <p className="plan-links">
        <Link className="plan-link" href={`/review/${year}`}>
          {year} in review
        </Link>
        {" · "}
        <Link className="plan-link" href="/calibration">
          Calibration
        </Link>
      </p>
      <PrintPoster />

      {loaded && view.noMisogi && (
        <p className="plan-flag">
          No misogi booked for {year} — the one big, hard thing that defines the year.
        </p>
      )}
      {loadError && <p className="marker-error">Couldn&rsquo;t load this year&rsquo;s plan.</p>}

      <div className="ym-scroll">
        <div className="ym-grid" role="grid" aria-label={`${year} calendar`}>
          <div className="ym-row ym-head" role="row">
            <span className="ym-label" />
            {DAYS.map((d) => (
              <span className="ym-daynum" key={d} role="columnheader">
                {d}
              </span>
            ))}
          </div>
          {view.months.map(({ spans, lanes }, m) => {
            const n = daysInMonth(year, m);
            const flagged = loaded && view.noMonthly.has(m);
            return (
              <div
                className="ym-row"
                key={m}
                role="row"
                style={{ "--lanes": Math.max(1, lanes) } as CSSProperties}
              >
                <span
                  className={"ym-label" + (flagged ? " flagged" : "")}
                  title={flagged ? "No monthly rock booked" : undefined}
                >
                  {MONTHS[m]}
                  {flagged && <span className="ym-flag" aria-label="no monthly rock" />}
                </span>
                {DAYS.map((d) => {
                  if (d > n) return <span className="ym-day ym-day--none" key={d} style={{ gridColumn: d + 1 }} />;
                  const iso = isoDay(year, m, d);
                  const cls = [
                    "ym-day",
                    isWeekendISO(iso) ? "ym-day--weekend" : "",
                    iso === today ? "ym-day--today" : "",
                    iso < today ? "ym-day--past" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <Link
                      className={cls}
                      href={`/day/${iso}`}
                      key={d}
                      role="gridcell"
                      style={{ gridColumn: d + 1 }}
                      aria-label={`${iso}${entryDays.has(iso) ? " · written" : ""}`}
                    >
                      {entryDays.has(iso) && <span className="ym-dot" />}
                    </Link>
                  );
                })}
                {spans.map(({ rock, from, to, lane }) => (
                  <button
                    className={`ym-rock ym-rock--${rock.status}`}
                    key={rock.id}
                    onClick={() => setEditingId(rock.id)}
                    style={
                      {
                        gridColumn: `${from + 1} / ${to + 2}`,
                        gridRow: lane + 2,
                        "--rock-accent": ROCK_CATEGORY_META[rock.category].accent,
                      } as CSSProperties
                    }
                    title={`${rock.title} · ${rock.start_date} → ${rock.end_date} · ${ROCK_TIER_META[rock.tier].label}`}
                    type="button"
                  >
                    {rock.tier === "misogi" && "★ "}
                    {rock.title}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </div>

      <ul className="plan-legend" aria-label="Categories">
        {ROCK_CATEGORIES.map((c) => (
          <li key={c} style={{ "--rock-accent": ROCK_CATEGORY_META[c].accent } as CSSProperties}>
            {ROCK_CATEGORY_META[c].label}
          </li>
        ))}
        <li className="plan-legend-note">★ misogi · ● written · ◆ month with no monthly rock</li>
      </ul>

      <section className="anchors" aria-labelledby="rocksTitle">
        <h3 id="rocksTitle">{editing ? "Edit rock" : "Book a rock"}</h3>
        {editing ? (
          <RockForm
            key={editing.id}
            initial={rockToInput(editing)}
            aims={aims}
            editing
            onSubmit={(input) => onUpdate(editing.id, input)}
            onCancel={() => setEditingId(null)}
            onDelete={() => onDelete(editing.id)}
          />
        ) : (
          <RockForm
            key={`new-${rocks.length}`}
            initial={emptyRock(thisYear && today >= `${year}-01-01` ? today : `${year}-01-01`)}
            aims={aims}
            editing={false}
            onSubmit={onCreate}
          />
        )}

        {rocks.length > 0 && (
          <ul className="anchor-list">
            {rocks.map((r) => (
              <li
                key={r.id}
                className={(editingId === r.id ? "editing " : "") + (r.status === "dropped" ? "dropped" : "")}
                style={{ "--anchor-accent": ROCK_CATEGORY_META[r.category].accent } as CSSProperties}
              >
                <span className="anchor-swatch" aria-hidden="true" />
                <span className="anchor-main">
                  <Link className="anchor-title plan-link" href={`/rock/${r.id}`}>
                    {r.tier === "misogi" && "★ "}
                    {r.title}
                  </Link>
                  <span className="anchor-meta">
                    {r.start_date === r.end_date ? r.start_date : `${r.start_date} → ${r.end_date}`} ·{" "}
                    {ROCK_TIER_META[r.tier].label} · {r.status}
                  </span>
                </span>
                <span className="anchor-actions">
                  <button type="button" onClick={() => setEditingId(r.id)}>
                    Edit
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
