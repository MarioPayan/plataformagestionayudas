import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { isValidUpdateCode } from "@/lib/updateCode";
import {
  MAX_EVIDENCE_PER_LOCATION,
  describeRejection,
  extensionFor,
  kindOf,
} from "@/lib/evidence";
import { StorageError, createUploadTicket, publicUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

function denied(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

async function guard(id: string, code: unknown) {
  if (!isValidUpdateCode(code)) {
    return denied("El código de actualización no es correcto. Vuelve a ingresarlo.", 403);
  }
  const location = await prisma.location.findUnique({ where: { id } });
  if (!location) return denied("No encontramos ese lugar.", 404);
  return null;
}

/**
 * Paso 1 de la subida: comprueba el archivo y devuelve el permiso para que el
 * navegador lo suba directo al almacenamiento.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = (await request.json()) as Record<string, unknown>;

    const problem = await guard(id, body.code);
    if (problem) return problem;

    const fileName = String(body.fileName ?? "archivo");
    const mimeType = String(body.mimeType ?? "");
    const sizeBytes = Number(body.sizeBytes ?? 0);

    const rejection = describeRejection(fileName, mimeType, sizeBytes);
    if (rejection) return denied(rejection, 400);

    const kind = kindOf(mimeType)!;

    const already = await prisma.evidence.count({ where: { locationId: id } });
    if (already >= MAX_EVIDENCE_PER_LOCATION) {
      return denied(
        `Este lugar ya tiene ${MAX_EVIDENCE_PER_LOCATION} evidencias, que es el máximo. ` +
          "Elimina alguna para subir otra.",
        400,
      );
    }

    const path = `${id}/${Date.now()}-${randomBytes(6).toString("hex")}.${extensionFor(mimeType)}`;
    const ticket = await createUploadTicket(path);

    return NextResponse.json({ ...ticket, kind });
  } catch (error) {
    // El motivo real se le muestra a quien actualiza: esta pantalla ya está
    // detrás del código, y sin el motivo no hay forma de arreglar nada.
    if (error instanceof StorageError) {
      console.error("Almacenamiento de evidencias:", error.message, error.detail ?? "");
      return denied(error.message, 503);
    }
    console.error("POST /api/locations/[id]/evidence", error);
    return denied(
      `No pudimos preparar la subida: ${error instanceof Error ? error.message : "error desconocido"}`,
      500,
    );
  }
}

/** Paso 2: el archivo ya está arriba, se registra para que se vea. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = (await request.json()) as Record<string, unknown>;

    const problem = await guard(id, body.code);
    if (problem) return problem;

    const path = String(body.path ?? "");
    const mimeType = String(body.mimeType ?? "");
    const sizeBytes = Number(body.sizeBytes ?? 0);
    const kind = kindOf(mimeType);

    if (!path.startsWith(`${id}/`) || !kind) {
      return denied("Los datos del archivo no son válidos.", 400);
    }

    const already = await prisma.evidence.count({ where: { locationId: id } });
    if (already >= MAX_EVIDENCE_PER_LOCATION) {
      return denied(`Este lugar ya tiene ${MAX_EVIDENCE_PER_LOCATION} evidencias.`, 400);
    }

    const evidence = await prisma.evidence.create({
      data: { locationId: id, kind, path, mimeType, sizeBytes },
    });

    return NextResponse.json({
      ok: true,
      evidence: {
        id: evidence.id,
        kind: evidence.kind,
        url: publicUrl(evidence.path),
        mimeType: evidence.mimeType,
        sizeBytes: evidence.sizeBytes,
      },
    });
  } catch (error) {
    console.error("PUT /api/locations/[id]/evidence", error);
    return denied("No pudimos guardar la evidencia. Intenta de nuevo.", 500);
  }
}
