import { describe, it, expect } from "vitest";
import { PAPERS, isPaper, pageCss, printUnitMm } from "@/lib/print";

describe("print sizes", () => {
  it("uses ISO 216 landscape dimensions", () => {
    expect(PAPERS.A1).toEqual({ width: 841, height: 594 });
    expect(PAPERS.A0).toEqual({ width: 1189, height: 841 });
    // A0 is A1 scaled by √2.
    expect(PAPERS.A0.width / PAPERS.A1.width).toBeCloseTo(Math.SQRT2, 2);
    expect(PAPERS.A0.height / PAPERS.A1.height).toBeCloseTo(Math.SQRT2, 2);
  });

  it("builds the @page rule", () => {
    expect(pageCss("A1")).toBe("@page { size: 841mm 594mm; margin: 12mm; }");
    expect(pageCss("A0")).toBe("@page { size: 1189mm 841mm; margin: 12mm; }");
  });

  it("scales the print unit with the sheet", () => {
    expect(printUnitMm("A1")).toBe(1);
    expect(printUnitMm("A0")).toBeCloseTo(1.414, 3);
  });

  it("recognises paper names only", () => {
    expect(isPaper("A1")).toBe(true);
    expect(isPaper("A4")).toBe(false);
    expect(isPaper("toString")).toBe(false);
  });
});
