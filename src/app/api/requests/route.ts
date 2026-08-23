import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  ValidationError,
  parseAmountCop,
  parseCoordinates,
  parseItems,
  requireEmail,
  requirePhone,
  requireText,
} from "@/lib/payload";

export const dynamic = "force-dynamic";

type LocationInput =
  | { kind: "existing"; id: string }
  | {
      kind: "new";
      name: string;
      reference: string | null;
      contactInfo: string | null;
      lat: number;
      lng: number;
    };

/** Valida el punto del mapa: uno existente o uno nuevo. */
function parseLocation(body: Record<string, unknown>): LocationInput {
  const existingId = body.locationId ? String(body.locationId) : "";
  if (existingId) return { kind: "existing", id: existingId };

  const newPoint = body.newLocation;
  if (!newPoint || typeof newPoint !== "object") {
    throw new ValidationError("Selecciona un punto en el mapa.");
  }

  const raw = newPoint as Record<string, unknown>;
  const { lat, lng } = parseCoordinates(raw.lat, raw.lng);

  return {
    kind: "new",
    name: requireText(raw.name, "Nombre del lugar", 160),
    reference: String(raw.reference ?? "").trim().slice(0, 500) || null,
    contactInfo: String(raw.contactInfo ?? "").trim().slice(0, 300) || null,
    lat,
    lng,
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const type = String(body.type ?? "");

    if (type !== "ARTICULOS" && type !== "DINERO") {
      throw new ValidationError("Selecciona qué tipo de ayuda necesitas.");
    }

    const locationInput = parseLocation(body);

    // Los datos de la solicitud se validan antes de tocar la base para no dejar
    // puntos huérfanos en el mapa si algo viene mal.
    const items = type === "ARTICULOS" ? parseItems(body.items, { withDescription: true }) : [];
    const money =
      type === "DINERO"
        ? {
            amountCop: parseAmountCop(body.amountCop),
            bankInfo: requireText(body.bankInfo, "Información de la cuenta bancaria", 2000),
            contactName: requireText(body.contactName, "Nombre y apellido", 160),
            phone: requirePhone(body.phoneCountry, body.phoneNumber),
            contactEmail: requireEmail(body.contactEmail),
          }
        : null;

    const result = await prisma.$transaction(async (tx) => {
      let locationId: string;

      if (locationInput.kind === "existing") {
        const found = await tx.location.findUnique({ where: { id: locationInput.id } });
        if (!found) throw new ValidationError("El punto seleccionado ya no existe.");
        locationId = found.id;
      } else {
        const created = await tx.location.create({
          data: {
            name: locationInput.name,
            reference: locationInput.reference,
            contactInfo: locationInput.contactInfo,
            lat: locationInput.lat,
            lng: locationInput.lng,
          },
        });
        locationId = created.id;
      }

      const aidRequest = await tx.aidRequest.create({
        data:
          type === "ARTICULOS"
            ? { locationId, type, items: { create: items } }
            : {
                locationId,
                type,
                amountCop: money!.amountCop,
                bankInfo: money!.bankInfo,
                contactName: money!.contactName,
                phoneCountry: money!.phone.country,
                phoneNumber: money!.phone.number,
                contactEmail: money!.contactEmail,
              },
      });

      // Lo solicitado suma al estado del punto, que es la tabla que se ve en
      // "Quiero ayudar" y la que se corrige con el código de actualización.
      for (const item of items) {
        await tx.locationItem.upsert({
          where: {
            locationId_matchKey_unit: { locationId, matchKey: item.matchKey, unit: item.unit },
          },
          update: { needed: { increment: item.quantity } },
          create: {
            locationId,
            itemKey: item.itemKey,
            customName: item.customName,
            matchKey: item.matchKey,
            unit: item.unit,
            needed: item.quantity,
          },
        });
      }

      return { requestId: aidRequest.id, locationId };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("POST /api/requests", error);
    return NextResponse.json(
      { error: "No pudimos guardar la solicitud. Intenta de nuevo." },
      { status: 500 },
    );
  }
}
