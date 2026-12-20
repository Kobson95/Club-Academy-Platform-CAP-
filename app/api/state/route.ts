import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    { error: "Deze route is uitgeschakeld. CAP gebruikt nu Supabase Auth en RLS." },
    { status: 410 }
  );
}

export async function PUT() {
  return NextResponse.json(
    { error: "Deze route is uitgeschakeld. CAP gebruikt nu Supabase Auth en RLS." },
    { status: 410 }
  );
}
