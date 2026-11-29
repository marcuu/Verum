import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { utcTs } from "@/lib/dates";
import { T_ANCHORS } from "@/lib/constants";
import { serverError } from "@/lib/apiError";
import { parseAnchorInput } from "@/lib/lifePlan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function anchorId(params: Ctx["params"]): Promise<number | null> {
  const { id } = await params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// PATCH /api/anchors/:id { title?, date?, kind?, person? } -> update
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const unauth = await requireAuth("PATCH");
  if (unauth) return unauth;

  const id = await anchorId(params);
  if (id === null) {
    return NextResponse.json({ error: "id must be a positive integer" }, { status: 400 });
  }

  const parsed = parseAnchorInput(await req.json().catch(() => null), {
    partial: true,
  });
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { data, error } = await getSupabaseAdmin()
    .from(T_ANCHORS)
    .update({ ...parsed.value, updated_at: utcTs() })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) return serverError("anchors.update", error);
  if (!data) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ ok: true, anchor: data });
}

// DELETE /api/anchors/:id
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const unauth = await requireAuth("DELETE");
  if (unauth) return unauth;

  const id = await anchorId(params);
  if (id === null) {
    return NextResponse.json({ error: "id must be a positive integer" }, { status: 400 });
  }

  const { error } = await getSupabaseAdmin().from(T_ANCHORS).delete().eq("id", id);
  if (error) return serverError("anchors.delete", error);
  return NextResponse.json({ ok: true });
}
