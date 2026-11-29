import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { isValidDayString, utcTs } from "@/lib/dates";
import { T_ROCKS } from "@/lib/constants";
import { badReference, isForeignKeyViolation, serverError } from "@/lib/apiError";
import { normaliseRock, parseRockInput } from "@/lib/rocks";
import { resolutionPatch } from "@/lib/forecast";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/rocks?from=YYYY-MM-DD&to=YYYY-MM-DD -> rocks overlapping the
// window (both optional), earliest first
export async function GET(req: NextRequest) {
  const unauth = await requireAuth("GET");
  if (unauth) return unauth;

  const from = req.nextUrl.searchParams.get("from");
  const to = req.nextUrl.searchParams.get("to");
  if ((from && !isValidDayString(from)) || (to && !isValidDayString(to))) {
    return NextResponse.json({ error: "from/to must be YYYY-MM-DD" }, { status: 400 });
  }

  let query = getSupabaseAdmin()
    .from(T_ROCKS)
    .select("*")
    .order("start_date", { ascending: true });
  if (to) query = query.lte("start_date", to);
  if (from) query = query.gte("end_date", from);

  const { data, error } = await query;
  if (error) return serverError("rocks.list", error);
  return NextResponse.json((data ?? []).map(normaliseRock));
}

// POST /api/rocks { title, start_date, end_date, category?, tier?, status?, aim_id? }
export async function POST(req: NextRequest) {
  const unauth = await requireAuth("POST");
  if (unauth) return unauth;

  const parsed = parseRockInput(await req.json().catch(() => null));
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { data, error } = await getSupabaseAdmin()
    .from(T_ROCKS)
    .insert({ ...parsed.value, ...resolutionPatch("planned", parsed.value.status, utcTs()) })
    .select("*")
    .single();

  if (isForeignKeyViolation(error)) return badReference("aim");
  if (error) return serverError("rocks.create", error);
  return NextResponse.json({ ok: true, rock: normaliseRock(data) });
}
