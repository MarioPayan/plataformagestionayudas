import { NextResponse } from "next/server";
import { getLocationPins } from "@/lib/aggregate";

export const dynamic = "force-dynamic";

export async function GET() {
  const pins = await getLocationPins();
  return NextResponse.json({ pins });
}
