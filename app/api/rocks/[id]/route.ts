import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { utcTs } from "@/lib/dates";
import { T_ROCKS } from "@/lib/constants";
import { serverError } from "@/lib/apiError";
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

// PATCH /api/rocks/:id { title?, start_date?, end_date?, category?, tier?, status? }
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
    .select("start_date, end_date")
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

  const { data, error } = await db
    .from(T_ROCKS)
    .update({ ...parsed.value, updated_at: utcTs() })
    .eq("id", id)
    .select("*")
    .maybeSingle();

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
