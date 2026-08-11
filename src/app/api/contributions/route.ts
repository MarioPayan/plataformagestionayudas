import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, randomToken, rememberClaimToken } from "@/lib/auth";
import { ValidationError, parseAmountCop, parseItems } from "@/lib/payload";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const type = String(body.type ?? "");
    const locationId = String(body.locationId ?? "");

    if (type !== "ARTICULOS" && type !== "DINERO") {
      throw new ValidationError("Selecciona el tipo de aporte.");
    }

    const location = await prisma.location.findUnique({ where: { id: locationId } });
    if (!location) throw new ValidationError("El lugar seleccionado ya no existe.");

    const user = await getSessionUser();
    const claimToken = randomToken();

    const contribution = await prisma.contribution.create({
      data: {
        locationId,
        type,
        status: "COMPROMETIDO",
        claimToken,
        userId: user?.id ?? null,
        amountCop: type === "DINERO" ? parseAmountCop(body.amountCop) : null,
        items:
          type === "ARTICULOS"
            ? { create: parseItems(body.items, { withDescription: false }) }
            : undefined,
      },
    });

    // Si aún no hay sesión, guardamos el token para asociar el aporte al
    // usuario cuando se registre o inicie sesión.
    if (!user) await rememberClaimToken(claimToken);

    return NextResponse.json({ ok: true, contributionId: contribution.id });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("POST /api/contributions", error);
    return NextResponse.json(
      { error: "No pudimos guardar tu aporte. Intenta de nuevo." },
      { status: 500 },
    );
  }
}
