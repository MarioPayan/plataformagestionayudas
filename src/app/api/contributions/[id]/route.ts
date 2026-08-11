import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Cambia el estado del aporte entre COMPROMETIDO y ENTREGADO. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Debes iniciar sesión." }, { status: 401 });
  }

  const { id } = await params;
  const body = (await request.json()) as Record<string, unknown>;
  const status = String(body.status ?? "");

  if (status !== "COMPROMETIDO" && status !== "ENTREGADO") {
    return NextResponse.json({ error: "Estado no válido." }, { status: 400 });
  }

  const contribution = await prisma.contribution.findUnique({ where: { id } });
  if (!contribution || contribution.userId !== user.id) {
    return NextResponse.json({ error: "No encontramos ese aporte." }, { status: 404 });
  }

  const updated = await prisma.contribution.update({
    where: { id },
    data: {
      status,
      deliveredAt: status === "ENTREGADO" ? new Date() : null,
    },
  });

  return NextResponse.json({ ok: true, status: updated.status });
}
