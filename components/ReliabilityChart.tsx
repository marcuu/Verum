"use client";

// Reliability diagram: for each probability bin, the mean forecast (x)
// against how often those forecasts came true (y). Points on the dashed
// diagonal are perfectly calibrated; below it is overconfident, above it
// underconfident. One series, so no legend — the title names it. A table
// view of the same bins sits beside it in the page.

import { useState } from "react";
import type { ReliabilityBin } from "@/lib/forecast";

const W = 320;
const H = 320;
const PAD = { l: 40, r: 22, t: 12, b: 36 };
const iw = W - PAD.l - PAD.r;
const ih = H - PAD.t - PAD.b;
const x = (v: number) => PAD.l + v * iw;
const y = (v: number) => PAD.t + (1 - v) * ih;
const TICKS = [0, 0.25, 0.5, 0.75, 1];
const pct = (v: number) => `${Math.round(v * 100)}%`;

export default function ReliabilityChart({ bins, label }: { bins: ReliabilityBin[]; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const points = bins
    .map((b, i) => ({ ...b, i }))
    .filter((b) => b.n > 0 && b.meanP !== null && b.observed !== null);
  const h = hover === null ? null : points.find((p) => p.i === hover) ?? null;

  return (
    <figure className="reliability">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Reliability diagram, ${label}: ${points.length} bins with forecasts`}
      >
        {TICKS.map((t) => (
          <g key={t}>
            <line className="rel-grid" x1={x(0)} x2={x(1)} y1={y(t)} y2={y(t)} />
            <text className="rel-tick" x={PAD.l - 6} y={y(t)} dy="0.32em" textAnchor="end">
              {pct(t)}
            </text>
            <text className="rel-tick" x={x(t)} y={H - PAD.b + 16} textAnchor="middle">
              {pct(t)}
            </text>
          </g>
        ))}
        <line className="rel-axis" x1={x(0)} x2={x(1)} y1={y(0)} y2={y(0)} />
        <line className="rel-diagonal" x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} />
        <text className="rel-axis-label" x={x(0.5)} y={H - 4} textAnchor="middle">
          Forecast
        </text>
        <text
          className="rel-axis-label"
          transform={`translate(10 ${y(0.5)}) rotate(-90)`}
          textAnchor="middle"
        >
          Came true
        </text>
        {points.length > 1 && (
          <polyline
            className="rel-line"
            points={points.map((p) => `${x(p.meanP!)},${y(p.observed!)}`).join(" ")}
          />
        )}
        {points.map((p) => (
          <g key={p.i}>
            <circle
              className={"rel-dot" + (hover === p.i ? " active" : "")}
              cx={x(p.meanP!)}
              cy={y(p.observed!)}
              r={5}
            />
            {/* Hit target larger than the mark. */}
            <circle
              className="rel-hit"
              cx={x(p.meanP!)}
              cy={y(p.observed!)}
              r={14}
              tabIndex={0}
              aria-label={`${pct(p.lo)}–${pct(p.hi)}: forecast ${pct(p.meanP!)}, came true ${pct(p.observed!)} of ${p.n}`}
              onMouseEnter={() => setHover(p.i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(p.i)}
              onBlur={() => setHover(null)}
            />
          </g>
        ))}
      </svg>
      {h && (
        <div
          className={"rel-tooltip" + (h.meanP! > 0.55 ? " rel-tooltip--left" : "")}
          style={{
            left: `${(x(h.meanP!) / W) * 100}%`,
            // Keep clear of the x-axis labels at the bottom.
            top: `${(y(Math.max(h.observed!, 0.2)) / H) * 100}%`,
          }}
          role="status"
        >
          <strong>
            {pct(h.lo)}–{pct(h.hi)} bin
          </strong>
          <span>Forecast {pct(h.meanP!)}</span>
          <span>
            Came true {pct(h.observed!)} · n = {h.n}
          </span>
        </div>
      )}
      <figcaption>
        Dashed line is perfect calibration. Below it, you were overconfident; above it, underconfident.
      </figcaption>
    </figure>
  );
}
