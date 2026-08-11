import { NextResponse } from "next/server";
import { signOut } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  await signOut();
  return NextResponse.redirect(new URL("/", new URL(request.url).origin), { status: 303 });
}
