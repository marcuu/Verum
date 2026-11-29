"use client";

import { useEffect } from "react";
import { Printer } from "lucide-react";
import { PAPERS, isPaper, pageCss, printUnitMm } from "@/lib/print";
import type { Paper } from "@/lib/print";

const STYLE_ID = "verum-poster-page";

// Apply a sheet: the @page rule plus the print unit the poster layout is
// built from. Exported so ?paper=A1 can preset it (handy for PDF tooling).
export function applyPaper(paper: Paper | null) {
  const root = document.documentElement;
  document.getElementById(STYLE_ID)?.remove();
  if (!paper) {
    delete root.dataset.paper;
    root.style.removeProperty("--u");
    return;
  }
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = pageCss(paper);
  document.head.appendChild(style);
  root.dataset.paper = paper;
  root.style.setProperty("--u", `${printUnitMm(paper)}mm`);
}

// "Print A1 / A0": the browser's print dialog does the PDF ("Save as PDF").
export default function PrintPoster() {
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("paper");
    if (isPaper(q)) applyPaper(q);
    const reset = () => {
      if (!isPaper(new URLSearchParams(window.location.search).get("paper"))) applyPaper(null);
    };
    window.addEventListener("afterprint", reset);
    return () => {
      window.removeEventListener("afterprint", reset);
      applyPaper(null);
    };
  }, []);

  return (
    <div className="plan-print" role="group" aria-label="Print poster">
      {(Object.keys(PAPERS) as Paper[]).map((p) => (
        <button
          key={p}
          type="button"
          title={`Print the year as an ${p} poster (choose "Save as PDF" for a file)`}
          onClick={() => {
            applyPaper(p);
            // Let the new @page rule land before the dialog snapshots layout.
            requestAnimationFrame(() => window.print());
          }}
        >
          <Printer size={13} aria-hidden="true" /> {p}
        </button>
      ))}
    </div>
  );
}
