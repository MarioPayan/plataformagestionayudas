import { prisma } from "./prisma";
import { displayItem, unitLabel } from "./catalog";
import { publicUrl } from "./storage";

export type ItemSummary = {
  id: string;
  itemKey: string;
  customName: string | null;
  matchKey: string;
  unit: string;
  unitLabel: string;
  label: string;
  icon: string;
  needed: number;
  /** Lo que ya se consiguió (antes "comprometido"). */
  obtained: number;
  delivered: number;
  /** Descripción de lo conseguido o entregado; se muestra como tooltip. */
  note: string | null;
  /** Detalles que escribió quien pidió la ayuda. */
  descriptions: string[];
};

export type MoneySummary = {
  needed: number;
  /** Lo que ya se consiguió (antes "comprometido"). */
  obtained: number;
  delivered: number;
  bankInfo: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
};

export type EvidenceItem = {
  id: string;
  kind: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
};

export type LocationDetail = {
  id: string;
  name: string;
  reference: string | null;
  contactInfo: string | null;
  /** Comentarios generales sobre la entrega en este punto. */
  comments: string | null;
  lat: number;
  lng: number;
  updatedAt: string | null;
  items: ItemSummary[];
  money: MoneySummary;
  /** Fotos y videos de las entregas en este punto. */
  evidence: EvidenceItem[];
};

/** Detalle de un punto con el cruce necesidad / conseguido / entregado. */
export async function getLocationDetail(locationId: string): Promise<LocationDetail | null> {
  const location = await prisma.location.findUnique({
    where: { id: locationId },
    include: {
      items: true,
      evidence: { orderBy: { createdAt: "asc" } },
      requests: { include: { items: true }, orderBy: { createdAt: "asc" } },
      contributions: true,
    },
  });
  if (!location) return null;

  // Los detalles que escribió quien pidió la ayuda siguen viniendo de las
  // solicitudes; las cifras vienen de la tabla del punto.
  const descriptions = new Map<string, string[]>();
  for (const request of location.requests) {
    for (const item of request.items) {
      const text = item.description?.trim();
      if (!text) continue;
      const key = `${item.matchKey}|${item.unit}`;
      descriptions.set(key, [...(descriptions.get(key) ?? []), text]);
    }
  }

  const items: ItemSummary[] = location.items
    .map((item) => {
      const info = displayItem(item.itemKey, item.customName);
      return {
        id: item.id,
        itemKey: item.itemKey,
        customName: item.customName,
        matchKey: item.matchKey,
        unit: item.unit,
        unitLabel: unitLabel(item.unit),
        label: info.label,
        icon: info.icon,
        needed: item.needed,
        obtained: item.obtained,
        delivered: item.delivered,
        note: item.note,
        descriptions: descriptions.get(`${item.matchKey}|${item.unit}`) ?? [],
      };
    })
    .sort((a, b) => {
      const pendingA = a.needed - a.delivered;
      const pendingB = b.needed - b.delivered;
      if (pendingA !== pendingB) return pendingB - pendingA;
      return a.label.localeCompare(b.label, "es", { sensitivity: "base" });
    });

  const moneyRequests = location.requests.filter((r) => r.type === "DINERO");
  const latestMoney = moneyRequests[moneyRequests.length - 1];
  const moneyContributions = location.contributions.filter((c) => c.type === "DINERO");

  const money: MoneySummary = {
    needed: moneyRequests.reduce((sum, r) => sum + (r.amountCop ?? 0), 0),
    obtained: moneyContributions.reduce((sum, c) => sum + (c.amountCop ?? 0), 0),
    delivered: moneyContributions
      .filter((c) => c.status === "ENTREGADO")
      .reduce((sum, c) => sum + (c.amountCop ?? 0), 0),
    bankInfo: latestMoney?.bankInfo ?? null,
    contactName: latestMoney?.contactName ?? null,
    contactPhone: latestMoney
      ? [latestMoney.phoneCountry, latestMoney.phoneNumber].filter(Boolean).join(" ") || null
      : null,
    contactEmail: latestMoney?.contactEmail ?? null,
  };

  return {
    id: location.id,
    name: location.name,
    reference: location.reference,
    contactInfo: location.contactInfo,
    comments: location.comments,
    lat: location.lat,
    lng: location.lng,
    updatedAt: location.updatedAt?.toISOString() ?? null,
    items,
    money,
    evidence: location.evidence.map((file) => ({
      id: file.id,
      kind: file.kind,
      url: publicUrl(file.path),
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
    })),
  };
}

export type LocationPin = {
  id: string;
  name: string;
  reference: string | null;
  contactInfo: string | null;
  lat: number;
  lng: number;
  itemsNeeded: number;
  itemsDelivered: number;
  moneyNeeded: number;
  moneyDelivered: number;
};

/** Todos los pines del mapa con un resumen ligero para pintar el estado. */
export async function getLocationPins(): Promise<LocationPin[]> {
  const locations = await prisma.location.findMany({
    include: {
      items: true,
      requests: { select: { amountCop: true } },
      contributions: { select: { amountCop: true, status: true, type: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return locations.map((location) => ({
    id: location.id,
    name: location.name,
    reference: location.reference,
    contactInfo: location.contactInfo,
    lat: location.lat,
    lng: location.lng,
    itemsNeeded: location.items.reduce((sum, i) => sum + i.needed, 0),
    itemsDelivered: location.items.reduce((sum, i) => sum + i.delivered, 0),
    moneyNeeded: location.requests.reduce((sum, r) => sum + (r.amountCop ?? 0), 0),
    moneyDelivered: location.contributions
      .filter((c) => c.type === "DINERO" && c.status === "ENTREGADO")
      .reduce((sum, c) => sum + (c.amountCop ?? 0), 0),
  }));
}
