"use client";

// Option 2 — Ledger. Index-first: one line of counts, the grid, then one
// list at a time behind tabs. Rows are dense; the whole row opens the sheet.

import { useState } from "react";
import type { CSSProperties } from "react";
import { chapterAccents } from "@/lib/chapters";
import { ANCHOR_KIND_META } from "@/lib/lifePlan";
import type { Highlight } from "@/lib/planViews";
import type { ViewProps } from "@/components/plan/types";
import { AimGlyph, AnchorGlyph, aimMeta, chapterSpan } from "@/components/plan/bits";

const TABS = ["left", "aims", "chapters", "anchors"] as const;
type LedgerTab = (typeof TABS)[number];

export default function LedgerView({ plan, highlights, grid, open }: ViewProps & { highlights: Highlight[] }) {
  const [tab, setTab] = useState<LedgerTab>("left");
  const accents = chapterAccents(plan.chapters);
  const counts: Record<LedgerTab, number> = {
    left: highlights.length,
    aims: plan.aims.length,
    chapters: plan.chapters.length,
    anchors: plan.anchors.length,
  };
  const label: Record<LedgerTab, string> = { left: "Left", aims: "Aims", chapters: "Chapters", anchors: "Anchors" };

  return (
    <div className="ledger">
      {highlights.length > 0 && (
        <p className="ledger-line">
          {highlights.slice(0, 3).map((h, i) => (
            <span key={h.key}>
              {i > 0 && " · "}
              <strong>{h.value}</strong> {h.label}
            </span>
          ))}
        </p>
      )}

      {grid}

      <div className="ledger-tabs" role="tablist" aria-label="Plan">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`ledger-tab-${t}`}
            aria-selected={tab === t}
            aria-controls="ledger-panel"
            onClick={() => setTab(t)}
          >
            {label[t]}
            <span className="ledger-count">{counts[t]}</span>
          </button>
        ))}
      </div>

      <div className="ledger-panel" id="ledger-panel" role="tabpanel" aria-labelledby={`ledger-tab-${tab}`}>
        {tab === "left" && (
          <ul className="ledger-list">
            {highlights.map((h) => (
              <li key={h.key} className="ledger-row ledger-row--static">
                <span className="ledger-num">{h.value}</span>
                <span className="ledger-main">
                  <span className="ledger-title">{h.label}</span>
                  {h.sub && <span className="ledger-meta">{h.sub}</span>}
                </span>
              </li>
            ))}
            {highlights.length === 0 && <li className="ledger-empty">Add anchors to count what&rsquo;s left.</li>}
            <li>
              <button type="button" className="ledger-new" onClick={() => open({ type: "anchor" })}>
                + New anchor
              </button>
            </li>
          </ul>
        )}

        {tab === "aims" && (
          <ul className="ledger-list">
            {plan.aims.map((a) => (
              <li key={a.id}>
                <button type="button" className="ledger-row" onClick={() => open({ type: "aim", id: a.id })}>
                  <AimGlyph aim={a} />
                  <span className="ledger-main">
                    <span className={"ledger-title" + (a.status === "dropped" ? " struck" : "")}>{a.title}</span>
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
        )}

        {tab === "chapters" && (
          <ul className="ledger-list">
            {plan.chapters.map((c) => (
              <li key={c.id}>
                <button type="button" className="ledger-row" onClick={() => open({ type: "chapter", id: c.id })}>
                  <span className="glyph glyph--band" aria-hidden="true" style={{ "--glyph": accents.get(c.id) } as CSSProperties} />
                  <span className="ledger-main">
                    <span className="ledger-title">{c.title}</span>
                    {c.theme && <span className="ledger-meta ledger-theme">{c.theme}</span>}
                  </span>
                  <span className="ledger-meta">{chapterSpan(c)}</span>
                </button>
              </li>
            ))}
            <li>
              <button type="button" className="ledger-new" onClick={() => open({ type: "chapter" })}>
                + New chapter
              </button>
            </li>
          </ul>
        )}

        {tab === "anchors" && (
          <ul className="ledger-list">
            {plan.anchors.map((a) => (
              <li key={a.id}>
                <button type="button" className="ledger-row" onClick={() => open({ type: "anchor", id: a.id })}>
                  <AnchorGlyph anchor={a} />
                  <span className="ledger-main">
                    <span className="ledger-title">{a.title}</span>
                    <span className="ledger-meta">
                      {ANCHOR_KIND_META[a.kind].label}
                      {a.person && ` · ${a.person}`}
                    </span>
                  </span>
                  <span className="ledger-meta">{a.date}</span>
                </button>
              </li>
            ))}
            <li>
              <button type="button" className="ledger-new" onClick={() => open({ type: "anchor" })}>
                + New anchor
              </button>
            </li>
          </ul>
        )}
      </div>
    </div>
  );
}
