import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { utcTs } from "@/lib/dates";
import { T_CHAPTERS } from "@/lib/constants";
import { serverError } from "@/lib/apiError";
import { parseChapterInput } from "@/lib/chapters";
import type { Chapter } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function chapterId(params: Ctx["params"]): Promise<number | null> {
  const { id } = await params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

const badId = () =>
  NextResponse.json({ error: "id must be a positive integer" }, { status: 400 });

// PATCH /api/chapters/:id { title?, start_date?, end_date?, theme? }
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const unauth = await requireAuth("PATCH");
  if (unauth) return unauth;

  const id = await chapterId(params);
  if (id === null) return badId();

  const parsed = parseChapterInput(await req.json().catch(() => null), {
    partial: true,
  });
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const db = getSupabaseAdmin();
  const { data: current, error: readError } = await db
    .from(T_CHAPTERS)
    .select("start_date, end_date")
    .eq("id", id)
    .maybeSingle();
  if (readError) return serverError("chapters.read", readError);
  if (!current) return NextResponse.json({ error: "not found" }, { status: 404 });

  // Check the range against the merged row so a half-update can't invert it.
  const merged = { ...(current as Pick<Chapter, "start_date" | "end_date">), ...parsed.value };
  if (merged.end_date !== null && merged.end_date! < merged.start_date!) {
    return NextResponse.json(
      { error: "end_date must be on or after start_date" },
      { status: 400 }
    );
  }

  const { data, error } = await db
    .from(T_CHAPTERS)
    .update({ ...parsed.value, updated_at: utcTs() })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) return serverError("chapters.update", error);
  if (!data) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ ok: true, chapter: data });
}

// DELETE /api/chapters/:id
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const unauth = await requireAuth("DELETE");
  if (unauth) return unauth;

  const id = await chapterId(params);
  if (id === null) return badId();

  const { error } = await getSupabaseAdmin().from(T_CHAPTERS).delete().eq("id", id);
  if (error) return serverError("chapters.delete", error);
  return NextResponse.json({ ok: true });
}
