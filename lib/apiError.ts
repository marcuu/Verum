import { NextResponse } from "next/server";

// Log the real database/internal error server-side, return a generic body.
// Raw Supabase/Postgres messages leak schema details (table and constraint
// names) to clients — especially bad when JOURNAL_PUBLIC_READ is enabled.
export function serverError(context: string, error: unknown): NextResponse {
  console.error(`[verum] ${context}:`, error);
  return NextResponse.json({ error: "internal_error" }, { status: 500 });
}

// A write that pointed at a row that doesn't exist (Postgres FK violation)
// is the caller's mistake, not ours: answer 400 instead of 500.
export function isForeignKeyViolation(error: unknown): boolean {
  return (
    !!error &&
    typeof error === "object" &&
    (error as { code?: string }).code === "23503"
  );
}

export function badReference(what: string): NextResponse {
  return NextResponse.json({ error: `unknown ${what}` }, { status: 400 });
}
