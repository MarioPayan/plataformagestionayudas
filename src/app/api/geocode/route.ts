import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export type GeocodeResult = {
  id: string;
  name: string;
  detail: string;
  lat: number;
  lng: number;
};

export type NominatimPlace = {
  place_id: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
};

/**
 * Convierte la respuesta de Nominatim en algo corto y legible: el nombre del
 * lugar como título y el resto de la dirección como detalle.
 */
export function toResults(raw: NominatimPlace[]): GeocodeResult[] {
  return raw
    .map((place) => {
      const parts = place.display_name.split(",").map((part) => part.trim());
      return {
        id: String(place.place_id),
        name: place.name?.trim() || parts[0] || place.display_name,
        detail: parts.slice(1).join(", "),
        lat: Number(place.lat),
        lng: Number(place.lon),
      };
    })
    .filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng));
}

/**
 * Busca lugares por nombre usando Nominatim (OpenStreetMap).
 *
 * Va por el servidor y no desde el navegador para poder enviar el
 * User-Agent que exige la política de uso de Nominatim y para no exponer
 * a cada visitante contra el servicio externo.
 */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";

  if (query.length < 3) {
    return NextResponse.json({ results: [] });
  }

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("limit", "6");
  url.searchParams.set("accept-language", "es");
  // Priorizamos Colombia, que es donde ocurre la emergencia.
  url.searchParams.set("countrycodes", "co");

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "PlataformaGestionAyudas/1.0 (iniciativa ciudadana; https://wa.me/573012712450)",
        Accept: "application/json",
      },
      // Nominatim pide no abusar; una hora de caché por búsqueda es de sobra.
      next: { revalidate: 3600 },
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "El buscador de lugares no está disponible ahora.", results: [] },
        { status: 502 },
      );
    }

    const raw = (await response.json()) as NominatimPlace[];
    return NextResponse.json({ results: toResults(raw) });
  } catch (error) {
    console.error("GET /api/geocode", error);
    return NextResponse.json(
      { error: "No pudimos conectarnos al buscador de lugares.", results: [] },
      { status: 502 },
    );
  }
}
