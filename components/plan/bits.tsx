"use client";

// Small presentational pieces shared by the three Life-tab layouts.

import type { CSSProperties } from "react";
import { ANCHOR_KIND_META } from "@/lib/lifePlan";
import { ROCK_CATEGORY_META } from "@/lib/rocks";
import type { Highlight } from "@/lib/planViews";
import type { Aim, Anchor, Chapter } from "@/lib/types";

export const year = (iso: string) => iso.slice(0, 4);

export function chapterSpan(c: Chapter): string {
  return `${year(c.start_date)} – ${c.end_date ? year(c.end_date) : "now on"}`;
}

export function aimMeta(a: Aim): string {
  const parts: string[] = [];
  if (a.target_year !== null) parts.push(`by ${a.target_year}`);
  if (a.forecast_p !== null) parts.push(`${Math.round(a.forecast_p * 100)}%`);
  if (a.status !== "open") parts.push(a.status);
  return parts.join(" · ");
}

export function AnchorGlyph({ anchor }: { anchor: Anchor }) {
  return (
    <span
      className="glyph glyph--anchor"
      aria-hidden="true"
      style={{ "--glyph": ANCHOR_KIND_META[anchor.kind].accent } as CSSProperties}
    />
  );
}

export function AimGlyph({ aim }: { aim: Aim }) {
  return (
    <span
      className={"glyph glyph--aim" + (aim.status === "done" ? " done" : aim.status === "dropped" ? " dropped" : "")}
      aria-hidden="true"
      style={{ "--glyph": ROCK_CATEGORY_META[aim.category].accent } as CSSProperties}
    />
  );
}

export function HighlightTile({ h }: { h: Highlight }) {
  return (
    <div className="hl-tile">
      <span className="hl-value">{h.value}</span>
      <span className="hl-label">{h.label}</span>
      {h.sub && <span className="hl-sub">{h.sub}</span>}
    </div>
  );
}
