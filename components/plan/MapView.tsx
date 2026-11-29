"use client";

// Option 3 — Map. Grid-first: layer chips above the grid, planning happens
// by tapping a week ("anchor here", "chapter starts here"), and below the
// grid there is only a colour key. Aims fold away.

import type { CSSProperties } from "react";
import { Plus } from "lucide-react";
import { chapterAccents } from "@/lib/chapters";
import type { Highlight } from "@/lib/planViews";
import type { GridLayers, GridMode } from "@/components/LifeCalendar";
import type { ViewProps } from "@/components/plan/types";
import { AimGlyph, AnchorGlyph, aimMeta, chapterSpan } from "@/components/plan/bits";

export type MapState = { layers: GridLayers; mode: GridMode };

export default function MapView({
  plan,
  highlights,
  grid,
  open,
  state,
  onState,
}: ViewProps & { highlights: Highlight[]; state: MapState; onState: (s: MapState) => void }) {
  const accents = chapterAccents(plan.chapters);
  const toggle = (k: keyof GridLayers) => onState({ ...state, layers: { ...state.layers, [k]: !state.layers[k] } });

  return (
    <div className="map">
      <div className="map-chips" role="group" aria-label="Layers">
        {(["chapters", "anchors", "markers"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={state.layers[k]} onClick={() => toggle(k)}>
            {k[0].toUpperCase() + k.slice(1)}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={state.mode === "coverage"}
          onClick={() => onState({ ...state, mode: state.mode === "coverage" ? "lived" : "coverage" })}
        >
          Coverage
        </button>
      </div>

      {highlights.length > 0 && (
        <p className="map-ticker">
          {highlights.slice(0, 2).map((h, i) => (
            <span key={h.key}>
              {i > 0 && " · "}
              <strong>{h.value}</strong> {h.label}
            </span>
          ))}
        </p>
      )}
      <p className="map-hint">Tap any week to add an anchor or start a chapter there.</p>

      {grid}

      <section className="map-key" aria-label="Key">
        {plan.chapters.length > 0 && (
          <div className="map-key-group">
            <p className="overline">Chapters</p>
            <div className="map-key-chips">
              {plan.chapters.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => open({ type: "chapter", id: c.id })}
                  style={{ "--glyph": accents.get(c.id) } as CSSProperties}
                  title={chapterSpan(c)}
                >
                  <span className="glyph glyph--band" aria-hidden="true" />
                  {c.title}
                </button>
              ))}
            </div>
          </div>
        )}
        {plan.anchors.length > 0 && (
          <div className="map-key-group">
            <p className="overline">Anchors</p>
            <div className="map-key-chips">
              {plan.anchors.map((a) => (
                <button key={a.id} type="button" onClick={() => open({ type: "anchor", id: a.id })} title={a.date}>
                  <AnchorGlyph anchor={a} />
                  {a.title}
                </button>
              ))}
            </div>
          </div>
        )}
        <details className="map-aims">
          <summary>
            Aims <span className="ledger-count">{plan.aims.length}</span>
          </summary>
          <ul className="ledger-list">
            {plan.aims.map((a) => (
              <li key={a.id}>
                <button type="button" className="ledger-row" onClick={() => open({ type: "aim", id: a.id })}>
                  <AimGlyph aim={a} />
                  <span className="ledger-main">
                    <span className="ledger-title">{a.title}</span>
                  </span>
                  <span className="ledger-meta">{aimMeta(a)}</span>
                </button>
              </li>
            ))}
            <li>
              <button type="button" className="ledger-new" onClick={() => open({ type: "aim" })}>
                + New aim
              </button>
            </li>
          </ul>
        </details>
        <button type="button" className="pill map-add" onClick={() => open({ type: "pick" })}>
          <Plus size={14} aria-hidden="true" /> Add to plan
        </button>
      </section>
    </div>
  );
}
