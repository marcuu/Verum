import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { utcTs } from "@/lib/dates";
import { T_AIMS, T_CHAPTERS, T_ROCKS } from "@/lib/constants";
import { badReference, isForeignKeyViolation, serverError } from "@/lib/apiError";
import { normaliseAim, parseAimInput } from "@/lib/aims";
import { normaliseRock } from "@/lib/rocks";
import { forecastLocked, resolutionPatch } from "@/lib/forecast";
import type { Aim } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function aimId(params: Ctx["params"]): Promise<number | null> {
  const { id } = await params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

const badId = () =>
  NextResponse.json({ error: "id must be a positive integer" }, { status: 400 });

// GET /api/aims/:id -> { aim, chapter, rocks } — the aim, its chapter and the
// rocks that serve it (earliest first)
export async function GET(_req: NextRequest, { params }: Ctx) {
  const unauth = await requireAuth("GET");
  if (unauth) return unauth;

  const id = await aimId(params);
  if (id === null) return badId();

  const db = getSupabaseAdmin();
  const { data: row, error } = await db.from(T_AIMS).select("*").eq("id", id).maybeSingle();
  if (error) return serverError("aims.get", error);
  if (!row) return NextResponse.json({ error: "not found" }, { status: 404 });
  const aim = normaliseAim(row);

  const [chapterRes, rocksRes] = await Promise.all([
    aim.chapter_id
      ? db.from(T_CHAPTERS).select("*").eq("id", aim.chapter_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    db.from(T_ROCKS).select("*").eq("aim_id", id).order("start_date", { ascending: true }),
  ]);
  if (chapterRes.error) return serverError("aims.get.chapter", chapterRes.error);
  if (rocksRes.error) return serverError("aims.get.rocks", rocksRes.error);

  return NextResponse.json({
    aim,
    chapter: chapterRes.data ?? null,
    rocks: (rocksRes.data ?? []).map(normaliseRock),
  });
}

// PATCH /api/aims/:id { title?, chapter_id?, category?, target_year?, status? }
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const unauth = await requireAuth("PATCH");
  if (unauth) return unauth;

  const id = await aimId(params);
  if (id === null) return badId();

  const parsed = parseAimInput(await req.json().catch(() => null), { partial: true });
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const db = getSupabaseAdmin();
  const { data: current, error: readError } = await db
    .from(T_AIMS)
    .select("status, forecast_p")
    .eq("id", id)
    .maybeSingle();
  if (readError) return serverError("aims.read", readError);
  if (!current) return NextResponse.json({ error: "not found" }, { status: 404 });

  const stored = current as Pick<Aim, "status" | "forecast_p">;
  if (forecastLocked(stored, parsed.value)) {
    return NextResponse.json(
      { error: "a forecast can't change once the aim has resolved" },
      { status: 409 }
    );
  }

  const now = utcTs();
  const { data, error } = await db
    .from(T_AIMS)
    .update({
      ...parsed.value,
      ...resolutionPatch(stored.status, parsed.value.status, now),
      updated_at: now,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (isForeignKeyViolation(error)) return badReference("chapter");
  if (error) return serverError("aims.update", error);
  if (!data) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ ok: true, aim: normaliseAim(data) });
}

// DELETE /api/aims/:id — its rocks keep living, unlinked (FK set null)
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const unauth = await requireAuth("DELETE");
  if (unauth) return unauth;

  const id = await aimId(params);
  if (id === null) return badId();

  const { error } = await getSupabaseAdmin().from(T_AIMS).delete().eq("id", id);
  if (error) return serverError("aims.delete", error);
  return NextResponse.json({ ok: true });
}
