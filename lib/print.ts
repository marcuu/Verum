// Poster printing for the Year view. ISO 216 sheets, landscape (the year is
// wide: 31 day columns). Pure helpers; the page applies them.

export const PAPERS = {
  A1: { width: 841, height: 594 },
  A0: { width: 1189, height: 841 },
} as const;

export type Paper = keyof typeof PAPERS;

export const PRINT_MARGIN_MM = 12;

export function isPaper(v: unknown): v is Paper {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(PAPERS, v);
}

// The @page rule for a sheet. Injected at print time so the browser's
// "Save as PDF" produces a correctly sized, single-sheet PDF.
export function pageCss(paper: Paper): string {
  const { width, height } = PAPERS[paper];
  return `@page { size: ${width}mm ${height}mm; margin: ${PRINT_MARGIN_MM}mm; }`;
}

// One design, two sheets: every printed length is a multiple of --u, which
// is 1mm on A1 and √2 mm on A0 (A0 is A1 scaled by √2 in each direction).
export function printUnitMm(paper: Paper): number {
  return PAPERS[paper].width / PAPERS.A1.width;
}
