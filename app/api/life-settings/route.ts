import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { localDay, utcTs } from "@/lib/dates";
import { T_LIFE_SETTINGS } from "@/lib/constants";
import { serverError } from "@/lib/apiError";
import { parseLifeSettingsInput, resolveLifeSettings } from "@/lib/lifePlan";
import type { LifeSettingsRow } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COLUMNS = "dob, life_years, updated_at";

function resolve(row: LifeSettingsRow | null) {
  return resolveLifeSettings(row, {
    dob: process.env.NEXT_PUBLIC_DOB,
    lifeYears: process.env.NEXT_PUBLIC_LIFE_YEARS,
  });
}

// GET /api/life-settings -> effective settings (stored values over env fallbacks)
export async function GET() {
  const unauth = await requireAuth("GET");
  if (unauth) return unauth;

  const { data, error } = await getSupabaseAdmin()
    .from(T_LIFE_SETTINGS)
    .select(COLUMNS)
    .eq("id", true)
    .maybeSingle();

  if (error) return serverError("lifeSettings.get", error);
  return NextResponse.json(resolve(data as LifeSettingsRow | null));
}

// PUT /api/life-settings { dob?, life_years? } -> null clears a field
export async function PUT(req: NextRequest) {
  const unauth = await requireAuth("PUT");
  if (unauth) return unauth;

  const parsed = parseLifeSettingsInput(
    await req.json().catch(() => null),
    localDay()
  );
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { data, error } = await getSupabaseAdmin()
    .from(T_LIFE_SETTINGS)
    .upsert({ id: true, ...parsed.value, updated_at: utcTs() }, { onConflict: "id" })
    .select(COLUMNS)
    .single();

  if (error) return serverError("lifeSettings.put", error);
  return NextResponse.json(resolve(data as LifeSettingsRow));
}
