import { NextResponse } from "next/server";
import { isValidUpdateCode } from "@/lib/updateCode";
import { diagnose } from "@/lib/storage";

export const dynamic = "force-dynamic";

/**
 * Revisa la configuración del almacenamiento y devuelve una lista legible.
 * Va detrás del código de actualización porque expone la dirección del
 * proyecto de Supabase.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  if (!isValidUpdateCode(body.code)) {
    return NextResponse.json({ error: "El código no es correcto." }, { status: 403 });
  }

  try {
    return NextResponse.json(await diagnose());
  } catch (error) {
    return NextResponse.json({
      ok: false,
      pasos: [
        {
          paso: "Conexión con Supabase",
          ok: false,
          detalle: error instanceof Error ? error.message : "Error desconocido",
        },
      ],
    });
  }
}
