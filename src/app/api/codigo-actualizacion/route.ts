import { NextResponse } from "next/server";
import { isValidUpdateCode } from "@/lib/updateCode";

export const dynamic = "force-dynamic";

/** Comprueba el código antes de mostrar la tabla editable. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  if (!isValidUpdateCode(body.code)) {
    return NextResponse.json(
      { error: "El código no es correcto. Verifícalo e intenta de nuevo." },
      { status: 403 },
    );
  }

  return NextResponse.json({ ok: true });
}
