import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { utcTs } from "@/lib/dates";
import { T_AIMS, T_ENTRIES, T_ROCKS } from "@/lib/constants";
import { normaliseAim } from "@/lib/aims";
import { forecastLocked, resolutionPatch } from "@/lib/forecast";
import { badReference, isForeignKeyViolation, serverError } from "@/lib/apiError";
import { normaliseRock, parseRockInput } from "@/lib/rocks";
import type { Rock } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function rockId(params: Ctx["params"]): Promise<number | null> {
  const { id } = await params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

const badId = () =>
  NextResponse.json({ error: "id must be a positive integer" }, { status: 400 });

// GET /api/rocks/:id -> { rock, aim, entries } — the rock with the aim it
// serves and the journal days linked to it (oldest first)
export async function GET(_req: NextRequest, { params }: Ctx) {
  const unauth = await requireAuth("GET");
  if (unauth) return unauth;

  const id = await rockId(params);
  if (id === null) return badId();

  const db = getSupabaseAdmin();
  const { data: row, error } = await db.from(T_ROCKS).select("*").eq("id", id).maybeSingle();
  if (error) return serverError("rocks.get", error);
  if (!row) return NextResponse.json({ error: "not found" }, { status: 404 });
  const rock = normaliseRock(row);

  const [aimRes, entriesRes] = await Promise.all([
    rock.aim_id
      ? db.from(T_AIMS).select("*").eq("id", rock.aim_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    db.from(T_ENTRIES).select("*").eq("rock_id", id).order("day", { ascending: true }),
  ]);
  if (aimRes.error) return serverError("rocks.get.aim", aimRes.error);
  if (entriesRes.error) return serverError("rocks.get.entries", entriesRes.error);

  return NextResponse.json({
    rock,
    aim: aimRes.data ? normaliseAim(aimRes.data) : null,
    entries: entriesRes.data ?? [],
  });
}

// PATCH /api/rocks/:id { title?, start_date?, end_date?, category?, tier?, status?, aim_id?, intent?, reflection? }
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const unauth = await requireAuth("PATCH");
  if (unauth) return unauth;

  const id = await rockId(params);
  if (id === null) return badId();

  const parsed = parseRockInput(await req.json().catch(() => null), {
    partial: true,
  });
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const db = getSupabaseAdmin();
  const { data: current, error: readError } = await db
    .from(T_ROCKS)
    .select("start_date, end_date, status, forecast_p")
    .eq("id", id)
    .maybeSingle();
  if (readError) return serverError("rocks.read", readError);
  if (!current) return NextResponse.json({ error: "not found" }, { status: 404 });

  // Check the range against the merged row so a half-update can't invert it.
  const merged = { ...(current as Pick<Rock, "start_date" | "end_date">), ...parsed.value };
  if (merged.end_date !== null && merged.end_date! < merged.start_date!) {
    return NextResponse.json(
      { error: "end_date must be on or after start_date" },
      { status: 400 }
    );
  }

  const stored = current as Pick<Rock, "status" | "forecast_p">;
  if (forecastLocked(stored, parsed.value)) {
    return NextResponse.json(
      { error: "a forecast can't change once the rock has resolved" },
      { status: 409 }
    );
  }

  const now = utcTs();
  const { data, error } = await db
    .from(T_ROCKS)
    .update({
      ...parsed.value,
      ...resolutionPatch(stored.status, parsed.value.status, now),
      updated_at: now,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (isForeignKeyViolation(error)) return badReference("aim");
  if (error) return serverError("rocks.update", error);
  if (!data) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ ok: true, rock: normaliseRock(data) });
}

// DELETE /api/rocks/:id
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const unauth = await requireAuth("DELETE");
  if (unauth) return unauth;

  const id = await rockId(params);
  if (id === null) return badId();

  const { error } = await getSupabaseAdmin().from(T_ROCKS).delete().eq("id", id);
  if (error) return serverError("rocks.delete", error);
  return NextResponse.json({ ok: true });
}
