import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { T_CHAPTERS } from "@/lib/constants";
import { serverError } from "@/lib/apiError";
import { parseChapterInput } from "@/lib/chapters";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/chapters -> every chapter, earliest first
export async function GET() {
  const unauth = await requireAuth("GET");
  if (unauth) return unauth;

  const { data, error } = await getSupabaseAdmin()
    .from(T_CHAPTERS)
    .select("*")
    .order("start_date", { ascending: true });

  if (error) return serverError("chapters.list", error);
  return NextResponse.json(data ?? []);
}

// POST /api/chapters { title, start_date, end_date?, theme? } -> create
export async function POST(req: NextRequest) {
  const unauth = await requireAuth("POST");
  if (unauth) return unauth;

  const parsed = parseChapterInput(await req.json().catch(() => null));
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { data, error } = await getSupabaseAdmin()
    .from(T_CHAPTERS)
    .insert(parsed.value)
    .select("*")
    .single();

  if (error) return serverError("chapters.create", error);
  return NextResponse.json({ ok: true, chapter: data });
}
