import { NextRequest, NextResponse } from "next/server";
import { createSeedState } from "@/lib/seed";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import { AcademyState } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const TABLE_NAME = "academy_state";
const CLUB_ROW_ID = "default";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
};

function isValidAcademyState(value: unknown): value is AcademyState {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<AcademyState>;
  return (
    Array.isArray(candidate.teams) &&
    Array.isArray(candidate.players) &&
    Array.isArray(candidate.trainings) &&
    Array.isArray(candidate.matches)
  );
}

export async function GET() {
  const supabase = getSupabaseServerClient();

  if (!supabase) {
    return NextResponse.json(
      { configured: false, state: null, updatedAt: null },
      { headers: NO_STORE_HEADERS }
    );
  }

  const { data, error } = await supabase
    .from(TABLE_NAME)
    .select("data, updated_at")
    .eq("id", CLUB_ROW_ID)
    .maybeSingle();

  if (error) {
    console.error("Supabase GET /api/state fout:", error.message);
    return NextResponse.json(
      { configured: true, state: null, error: error.message },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  if (!data) {
    const seed = createSeedState();
    const nowIso = new Date().toISOString();

    const { error: seedError } = await supabase
      .from(TABLE_NAME)
      .upsert(
        { id: CLUB_ROW_ID, data: seed, updated_at: nowIso },
        { onConflict: "id", ignoreDuplicates: true }
      );

    if (seedError) {
      console.error("Supabase seed fout:", seedError.message);
      return NextResponse.json(
        { configured: true, state: seed, updatedAt: null },
        { headers: NO_STORE_HEADERS }
      );
    }

    const { data: afterSeed } = await supabase
      .from(TABLE_NAME)
      .select("data, updated_at")
      .eq("id", CLUB_ROW_ID)
      .maybeSingle();

    if (afterSeed && isValidAcademyState(afterSeed.data)) {
      return NextResponse.json(
        {
          configured: true,
          state: afterSeed.data,
          updatedAt: (afterSeed.updated_at as string | null) ?? nowIso,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { configured: true, state: seed, updatedAt: nowIso },
      { headers: NO_STORE_HEADERS }
    );
  }

  if (!isValidAcademyState(data.data)) {
    console.error("Supabase GET /api/state: ongeldig data-formaat in database");
    return NextResponse.json(
      { configured: true, state: null, error: "Ongeldig database-formaat" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      configured: true,
      state: data.data,
      updatedAt: (data.updated_at as string | null) ?? null,
    },
    { headers: NO_STORE_HEADERS }
  );
}

export async function PUT(request: NextRequest) {
  const supabase = getSupabaseServerClient();

  if (!supabase) {
    return NextResponse.json(
      { configured: false, ok: false },
      { headers: NO_STORE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { configured: true, ok: false, error: "Ongeldige JSON" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (!isValidAcademyState(body)) {
    return NextResponse.json(
      { configured: true, ok: false, error: "Ongeldig AcademyState formaat" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const nowIso = new Date().toISOString();

  const { error } = await supabase
    .from(TABLE_NAME)
    .upsert(
      { id: CLUB_ROW_ID, data: body, updated_at: nowIso },
      { onConflict: "id" }
    );

  if (error) {
    console.error("Supabase PUT /api/state fout:", error.message);
    return NextResponse.json(
      { configured: true, ok: false, error: error.message },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    { configured: true, ok: true, updatedAt: nowIso },
    { headers: NO_STORE_HEADERS }
  );
}
