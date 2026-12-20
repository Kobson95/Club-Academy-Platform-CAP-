import { NextRequest, NextResponse } from "next/server";
import { createSeedState } from "@/lib/seed";
import { AcademyState } from "@/lib/types";

// In-memory demo cache voor serverless instances; vervangbaar door Supabase Postgres
let memoryState: AcademyState = createSeedState();

export async function GET() {
  return NextResponse.json(memoryState, { status: 200 });
}

export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json()) as AcademyState;
    if (!body || !Array.isArray(body.teams) || !Array.isArray(body.players)) {
      return NextResponse.json({ error: "Ongeldige payload" }, { status: 400 });
    }
    memoryState = body;
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json({ error: "Kon JSON niet verwerken" }, { status: 400 });
  }
}
