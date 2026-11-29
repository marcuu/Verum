import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { T_ENTRIES } from "@/lib/constants";
import { badReference, isForeignKeyViolation, serverError } from "@/lib/apiError";
import { isValidDayString, utcTs } from "@/lib/dates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/entries/:day -> single entry (or empty shell if none)
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ day: string }> }
) {
  const unauth = await requireAuth("GET");
  if (unauth) return unauth;

  const { day } = await params;
  if (!isValidDayString(day)) {
    return NextResponse.json({ error: "invalid day" }, { status: 400 });
  }
  const db = getSupabaseAdmin();

  const { data, error } = await db
    .from(T_ENTRIES)
    .select("*")
    .eq("day", day)
    .maybeSingle();

  if (error) {
    return serverError("entries.get", error);
  }
  return NextResponse.json(data ?? { day, text: "" });
}

// DELETE /api/entries/:day
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ day: string }> }
) {
  const unauth = await requireAuth("DELETE");
  if (unauth) return unauth;

  const { day } = await params;
  if (!isValidDayString(day)) {
    return NextResponse.json({ error: "invalid day" }, { status: 400 });
  }
  const db = getSupabaseAdmin();

  const { error } = await db.from(T_ENTRIES).delete().eq("day", day);
  if (error) {
    return serverError("entries.delete", error);
  }
  return NextResponse.json({ ok: true });
}

// PATCH /api/entries/:day { rock_id } -> link the day's entry to a rock
// (null unlinks). Only an existing entry can be linked; text is untouched.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ day: string }> }
) {
  const unauth = await requireAuth("PATCH");
  if (unauth) return unauth;

  const { day } = await params;
  if (!isValidDayString(day)) {
    return NextResponse.json({ error: "invalid day" }, { status: 400 });
  }

  const body = (await req.json().catch(() => null)) as { rock_id?: unknown } | null;
  if (!body || !("rock_id" in body)) {
    return NextResponse.json({ error: "rock_id required" }, { status: 400 });
  }
  let rockId: number | null = null;
  if (body.rock_id !== null) {
    const n = Number(body.rock_id);
    if (!Number.isInteger(n) || n <= 0) {
      return NextResponse.json(
        { error: "rock_id must be a positive integer or null" },
        { status: 400 }
      );
    }
    rockId = n;
  }

  const { data, error } = await getSupabaseAdmin()
    .from(T_ENTRIES)
    .update({ rock_id: rockId, updated_at: utcTs() })
    .eq("day", day)
    .select("*")
    .maybeSingle();

  if (isForeignKeyViolation(error)) return badReference("rock");
  if (error) return serverError("entries.link", error);
  if (!data) return NextResponse.json({ error: "no entry for that day" }, { status: 404 });
  return NextResponse.json({ ok: true, entry: data });
}
