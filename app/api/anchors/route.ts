import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { T_ANCHORS } from "@/lib/constants";
import { serverError } from "@/lib/apiError";
import { parseAnchorInput } from "@/lib/lifePlan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/anchors -> every anchor, soonest first
export async function GET() {
  const unauth = await requireAuth("GET");
  if (unauth) return unauth;

  const { data, error } = await getSupabaseAdmin()
    .from(T_ANCHORS)
    .select("*")
    .order("date", { ascending: true });

  if (error) return serverError("anchors.list", error);
  return NextResponse.json(data ?? []);
}

// POST /api/anchors { title, date, kind, person? } -> create
export async function POST(req: NextRequest) {
  const unauth = await requireAuth("POST");
  if (unauth) return unauth;

  const parsed = parseAnchorInput(await req.json().catch(() => null));
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { data, error } = await getSupabaseAdmin()
    .from(T_ANCHORS)
    .insert(parsed.value)
    .select("*")
    .single();

  if (error) return serverError("anchors.create", error);
  return NextResponse.json({ ok: true, anchor: data });
}
