import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getLocationDetail } from "@/lib/aggregate";
import { ValidationError, parseComments, parseTallyRows } from "@/lib/payload";
import { isValidUpdateCode } from "@/lib/updateCode";

export const dynamic = "force-dynamic";

/**
 * Reemplaza la tabla de artículos de un punto con lo que quedó en pantalla.
 *
 * Recibe la tabla completa: las filas que ya no vengan se eliminan (así
 * funciona el ícono de basura) y las nuevas se crean. Todo ocurre dentro de
 * una transacción, de modo que un error deja el punto exactamente como estaba.
 */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = (await request.json()) as Record<string, unknown>;

    if (!isValidUpdateCode(body.code)) {
      return NextResponse.json(
        { error: "El código de actualización no es correcto. Vuelve a ingresarlo." },
        { status: 403 },
      );
    }

    const location = await prisma.location.findUnique({ where: { id } });
    if (!location) {
      return NextResponse.json({ error: "No encontramos ese lugar." }, { status: 404 });
    }

    const rows = parseTallyRows(body.rows);
    const comments = parseComments(body.comments);

    await prisma.$transaction(async (tx) => {
      await tx.location.update({ where: { id }, data: { comments } });

      const current = await tx.locationItem.findMany({ where: { locationId: id } });
      const keep = new Set(rows.map((row) => `${row.matchKey}|${row.unit}`));

      const removed = current.filter((item) => !keep.has(`${item.matchKey}|${item.unit}`));
      if (removed.length > 0) {
        await tx.locationItem.deleteMany({ where: { id: { in: removed.map((i) => i.id) } } });
      }

      for (const row of rows) {
        await tx.locationItem.upsert({
          where: {
            locationId_matchKey_unit: {
              locationId: id,
              matchKey: row.matchKey,
              unit: row.unit,
            },
          },
          update: {
            itemKey: row.itemKey,
            customName: row.customName,
            needed: row.needed,
            obtained: row.obtained,
            delivered: row.delivered,
            note: row.note,
          },
          create: {
            locationId: id,
            itemKey: row.itemKey,
            customName: row.customName,
            matchKey: row.matchKey,
            unit: row.unit,
            needed: row.needed,
            obtained: row.obtained,
            delivered: row.delivered,
            note: row.note,
          },
        });
      }
    });

    const detail = await getLocationDetail(id);
    return NextResponse.json({ ok: true, location: detail });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("PUT /api/locations/[id]/items", error);
    return NextResponse.json(
      { error: "No pudimos guardar los cambios. Revisa tu conexión e intenta de nuevo." },
      { status: 500 },
    );
  }
}
