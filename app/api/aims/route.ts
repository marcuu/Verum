import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { T_AIMS } from "@/lib/constants";
import { badReference, isForeignKeyViolation, serverError } from "@/lib/apiError";
import { normaliseAim, parseAimInput } from "@/lib/aims";
import { resolutionPatch } from "@/lib/forecast";
import { utcTs } from "@/lib/dates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/aims -> every aim, by target year (undated last), then age
export async function GET() {
  const unauth = await requireAuth("GET");
  if (unauth) return unauth;

  const { data, error } = await getSupabaseAdmin()
    .from(T_AIMS)
    .select("*")
    .order("target_year", { ascending: true, nullsFirst: false })
    .order("id", { ascending: true });

  if (error) return serverError("aims.list", error);
  return NextResponse.json((data ?? []).map(normaliseAim));
}

// POST /api/aims { title, chapter_id?, category?, target_year?, status? }
export async function POST(req: NextRequest) {
  const unauth = await requireAuth("POST");
  if (unauth) return unauth;

  const parsed = parseAimInput(await req.json().catch(() => null));
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { data, error } = await getSupabaseAdmin()
    .from(T_AIMS)
    .insert({ ...parsed.value, ...resolutionPatch("open", parsed.value.status, utcTs()) })
    .select("*")
    .single();

  if (isForeignKeyViolation(error)) return badReference("chapter");
  if (error) return serverError("aims.create", error);
  return NextResponse.json({ ok: true, aim: normaliseAim(data) });
}
