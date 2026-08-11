import { prisma } from "./prisma";
import { displayItem, unitLabel } from "./catalog";

export type ItemSummary = {
  matchKey: string;
  unit: string;
  unitLabel: string;
  label: string;
  icon: string;
  needed: number;
  committed: number;
  delivered: number;
  descriptions: string[];
};

export type MoneySummary = {
  needed: number;
  committed: number;
  delivered: number;
  bankInfo: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
};

export type LocationDetail = {
  id: string;
  name: string;
  reference: string | null;
  lat: number;
  lng: number;
  items: ItemSummary[];
  money: MoneySummary;
};

type Bucket = Omit<ItemSummary, "unitLabel">;

function bucketOf(
  map: Map<string, Bucket>,
  matchKey: string,
  unit: string,
  itemKey: string,
  customName: string | null,
): Bucket {
  const id = `${matchKey}|${unit}`;
  let bucket = map.get(id);
  if (!bucket) {
    const info = displayItem(itemKey, customName);
    bucket = {
      matchKey,
      unit,
      label: info.label,
      icon: info.icon,
      needed: 0,
      committed: 0,
      delivered: 0,
      descriptions: [],
    };
    map.set(id, bucket);
  }
  return bucket;
}

/** Detalle de un punto con el cruce necesidad / compromiso / entrega. */
export async function getLocationDetail(locationId: string): Promise<LocationDetail | null> {
  const location = await prisma.location.findUnique({
    where: { id: locationId },
    include: {
      requests: { include: { items: true }, orderBy: { createdAt: "asc" } },
      contributions: { include: { items: true } },
    },
  });
  if (!location) return null;

  const buckets = new Map<string, Bucket>();

  for (const request of location.requests) {
    for (const item of request.items) {
      const bucket = bucketOf(buckets, item.matchKey, item.unit, item.itemKey, item.customName);
      bucket.needed += item.quantity;
      if (item.description?.trim()) bucket.descriptions.push(item.description.trim());
    }
  }

  for (const contribution of location.contributions) {
    for (const item of contribution.items) {
      const bucket = bucketOf(buckets, item.matchKey, item.unit, item.itemKey, item.customName);
      bucket.committed += item.quantity;
      if (contribution.status === "ENTREGADO") bucket.delivered += item.quantity;
    }
  }

  const items: ItemSummary[] = [...buckets.values()]
    .map((b) => ({ ...b, unitLabel: unitLabel(b.unit) }))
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
    committed: moneyContributions.reduce((sum, c) => sum + (c.amountCop ?? 0), 0),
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
    lat: location.lat,
    lng: location.lng,
    items,
    money,
  };
}

export type LocationPin = {
  id: string;
  name: string;
  reference: string | null;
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
      requests: { include: { items: true } },
      contributions: { include: { items: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return locations.map((location) => {
    const itemsNeeded = location.requests.reduce(
      (sum, r) => sum + r.items.reduce((s, i) => s + i.quantity, 0),
      0,
    );
    const itemsDelivered = location.contributions
      .filter((c) => c.status === "ENTREGADO")
      .reduce((sum, c) => sum + c.items.reduce((s, i) => s + i.quantity, 0), 0);
    const moneyNeeded = location.requests.reduce((sum, r) => sum + (r.amountCop ?? 0), 0);
    const moneyDelivered = location.contributions
      .filter((c) => c.status === "ENTREGADO")
      .reduce((sum, c) => sum + (c.amountCop ?? 0), 0);

    return {
      id: location.id,
      name: location.name,
      reference: location.reference,
      lat: location.lat,
      lng: location.lng,
      itemsNeeded,
      itemsDelivered,
      moneyNeeded,
      moneyDelivered,
    };
  });
}

export function formatCop(value: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}
