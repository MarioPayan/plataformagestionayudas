import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isValidUpdateCode } from "@/lib/updateCode";
import { StorageError, deleteObject } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; evidenceId: string }> },
) {
  try {
    const { id, evidenceId } = await params;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

    if (!isValidUpdateCode(body.code)) {
      return NextResponse.json(
        { error: "El código de actualización no es correcto." },
        { status: 403 },
      );
    }

    const evidence = await prisma.evidence.findUnique({ where: { id: evidenceId } });
    if (!evidence || evidence.locationId !== id) {
      return NextResponse.json({ error: "No encontramos esa evidencia." }, { status: 404 });
    }

    // El registro se borra siempre; si el archivo ya no está en el
    // almacenamiento, no tiene sentido dejar la fila colgando.
    try {
      await deleteObject(evidence.path);
    } catch (storageError) {
      const detalle =
        storageError instanceof StorageError ? storageError.detail : String(storageError);
      console.error("No se pudo borrar el archivo del almacenamiento:", detalle);
    }

    await prisma.evidence.delete({ where: { id: evidenceId } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/locations/[id]/evidence/[evidenceId]", error);
    return NextResponse.json(
      {
        error:
          "No pudimos eliminar el archivo en este momento. Vuelve a intentarlo; " +
          "si sigue pasando, avísale al equipo que coordina la plataforma.",
      },
      { status: 500 },
    );
  }
}
