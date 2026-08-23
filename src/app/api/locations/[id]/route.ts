import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getLocationDetail } from "@/lib/aggregate";
import { ValidationError, requireText } from "@/lib/payload";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getLocationDetail(id);
  if (!detail) {
    return NextResponse.json({ error: "No encontramos ese lugar." }, { status: 404 });
  }
  return NextResponse.json({ location: detail });
}

/**
 * Actualiza los datos del punto: nombre, referencia e información de contacto.
 *
 * Solo toca esos tres campos. Las solicitudes y los aportes ya registrados
 * quedan intactos, igual que la ubicación en el mapa.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = (await request.json()) as Record<string, unknown>;

    const existing = await prisma.location.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "No encontramos ese lugar." }, { status: 404 });
    }

    const name = requireText(body.name, "Nombre del lugar", 160);
    const reference = String(body.reference ?? "").trim().slice(0, 500) || null;
    const contactInfo = String(body.contactInfo ?? "").trim().slice(0, 300) || null;

    await prisma.location.update({
      where: { id },
      data: { name, reference, contactInfo },
    });

    const detail = await getLocationDetail(id);
    return NextResponse.json({ ok: true, location: detail });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("PATCH /api/locations/[id]", error);
    return NextResponse.json(
      { error: "No pudimos guardar los cambios. Intenta de nuevo." },
      { status: 500 },
    );
  }
}
