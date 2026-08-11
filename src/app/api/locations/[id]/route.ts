import { NextResponse } from "next/server";
import { getLocationDetail } from "@/lib/aggregate";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getLocationDetail(id);
  if (!detail) {
    return NextResponse.json({ error: "No encontramos ese lugar." }, { status: 404 });
  }
  return NextResponse.json({ location: detail });
}
