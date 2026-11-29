"use client";

// How good are your forecasts? Every resolved rock and aim that carried a
// probability, scored: Brier score overall and by year, and a reliability
// diagram (with its table) for any one year or all of them.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { api } from "@/lib/client";
import { brierScore, byYear, collectForecasts, reliabilityBins } from "@/lib/forecast";
import type { Aim, Rock } from "@/lib/types";
import ReliabilityChart from "@/components/ReliabilityChart";

const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);

export default function Calibration() {
  const [rocks, setRocks] = useState<Rock[]>([]);
  const [aims, setAims] = useState<Aim[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [year, setYear] = useState<number | "all">("all");

  useEffect(() => {
    let cancelled = false;
    Promise.all([api<Rock[]>("/rocks"), api<Aim[]>("/aims")])
      .then(([r, a]) => {
        if (cancelled) return;
        setRocks(r);
        setAims(a);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const all = useMemo(() => collectForecasts(rocks, aims), [rocks, aims]);
  const years = useMemo(() => byYear(all), [all]);
  const shown = year === "all" ? all : all.filter((f) => f.year === year);
  const bins = reliabilityBins(shown);
  const brier = brierScore(shown);
  const pending =
    rocks.filter((r) => r.forecast_p !== null && r.status === "planned").length +
    aims.filter((a) => a.forecast_p !== null && a.status === "open").length;

  return (
    <div className="wrap plan-day calibration">
      <header className="year-head">
        <Link className="year-back" href="/?tab=life" aria-label="Back to Life">
          <ArrowLeft size={15} aria-hidden="true" /> Life
        </Link>
      </header>
      <h1 className="plan-day-title">Calibration</h1>

      {error && <p className="marker-error">Couldn&rsquo;t load forecasts.</p>}

      {loaded && all.length === 0 ? (
        <p className="remaining-empty">
          Nothing to score yet. Give a rock or an aim a &ldquo;chance it happens&rdquo;, and once it&rsquo;s
          done or dropped it lands here.
          {pending > 0 && ` ${pending} forecast${pending === 1 ? " is" : "s are"} waiting to resolve.`}
        </p>
      ) : (
        loaded && (
          <>
            <div className="cal-filter" role="group" aria-label="Year">
              <button type="button" aria-pressed={year === "all"} onClick={() => setYear("all")}>
                All
              </button>
              {years.map((y) => (
                <button key={y.year} type="button" aria-pressed={year === y.year} onClick={() => setYear(y.year)}>
                  {y.year}
                </button>
              ))}
            </div>

            <div className="cal-hero">
              <p className="cal-hero-num">{brier === null ? "—" : brier.toFixed(3)}</p>
              <p className="cal-hero-label">
                Brier score · {shown.length} forecast{shown.length === 1 ? "" : "s"} · lower is better (0.25 =
                always saying 50%)
              </p>
            </div>

            <ReliabilityChart bins={bins} label={year === "all" ? "all years" : String(year)} />

            <table className="cal-table">
              <caption>Reliability by bin</caption>
              <thead>
                <tr>
                  <th scope="col">Bin</th>
                  <th scope="col">n</th>
                  <th scope="col">Mean forecast</th>
                  <th scope="col">Came true</th>
                </tr>
              </thead>
              <tbody>
                {bins
                  .filter((b) => b.n > 0)
                  .map((b) => (
                    <tr key={b.lo}>
                      <td>
                        {pct(b.lo)}–{pct(b.hi)}
                      </td>
                      <td>{b.n}</td>
                      <td>{pct(b.meanP)}</td>
                      <td>{pct(b.observed)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>

            {years.length > 1 && (
              <table className="cal-table">
                <caption>Brier score by year</caption>
                <thead>
                  <tr>
                    <th scope="col">Year</th>
                    <th scope="col">n</th>
                    <th scope="col">Brier</th>
                  </tr>
                </thead>
                <tbody>
                  {years.map((y) => (
                    <tr key={y.year}>
                      <td>{y.year}</td>
                      <td>{y.n}</td>
                      <td>{y.brier.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <section className="plan-day-entry" aria-label="Scored forecasts">
              <p className="overline">Scored</p>
              <ul className="anchor-list">
                {shown.map((f) => (
                  <li key={`${f.kind}-${f.id}`}>
                    <span className="anchor-main">
                      <Link className="anchor-title plan-link" href={`/${f.kind}/${f.id}`}>
                        {f.title}
                      </Link>
                      <span className="anchor-meta">
                        {f.kind} · {f.year} · said {pct(f.p)} · {f.outcome ? "happened" : "didn't"} · (
                        {((f.p - f.outcome) ** 2).toFixed(2)})
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              {pending > 0 && (
                <p className="life-settings-status">
                  {pending} forecast{pending === 1 ? "" : "s"} still waiting to resolve.
                </p>
              )}
            </section>
          </>
        )
      )}
    </div>
  );
}
