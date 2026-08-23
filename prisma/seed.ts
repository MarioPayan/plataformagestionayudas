/**
 * Datos de ejemplo para probar la plataforma en desarrollo.
 * Ejecuta: npm run db:seed
 */
import { PrismaClient } from "@prisma/client";
import { buildMatchKey } from "../src/lib/catalog";

const prisma = new PrismaClient();

type SeedItem = {
  itemKey: string;
  quantity: number;
  unit: "UNIDADES" | "KILOGRAMOS";
  description?: string;
  customName?: string;
};

const LOCATIONS: {
  name: string;
  reference: string;
  contactInfo?: string;
  lat: number;
  lng: number;
  items?: SeedItem[];
  money?: { amountCop: number; bankInfo: string; contactName: string; phoneNumber: string; email: string };
}[] = [
  {
    name: "Barrio La Esperanza, Popayán",
    reference: "Junto al polideportivo del barrio",
    contactInfo: "Luz Marina Chará · 3164447788",
    lat: 2.4448,
    lng: -76.6147,
    items: [
      { itemKey: "agua", quantity: 500, unit: "UNIDADES", description: "Botellones o bolsas de agua para 120 familias." },
      { itemKey: "panales", quantity: 200, unit: "UNIDADES", description: "Tallas M y G." },
      { itemKey: "cobijas", quantity: 150, unit: "UNIDADES" },
      { itemKey: "alimentos_no_perecederos", quantity: 300, unit: "KILOGRAMOS", description: "Arroz, panela, atún y lentejas." },
    ],
  },
  {
    name: "Vereda El Progreso, Silvia",
    reference: "Escuela rural, entrada por la vía principal",
    contactInfo: "María Fernanda Ruiz · 3105557890",
    lat: 2.6117,
    lng: -76.3798,
    items: [
      { itemKey: "carpas", quantity: 40, unit: "UNIDADES", description: "Seis familias siguen durmiendo a la intemperie." },
      { itemKey: "linternas", quantity: 60, unit: "UNIDADES" },
      { itemKey: "medicamentos", quantity: 80, unit: "UNIDADES", description: "Analgésicos y antibióticos básicos." },
    ],
    money: {
      amountCop: 8000000,
      bankInfo: "Bancolombia · Cuenta de ahorros 123-456789-00 · Junta de Acción Comunal El Progreso · NIT 900123456-1",
      contactName: "María Fernanda Ruiz",
      phoneNumber: "3105557890",
      email: "jac.elprogreso@example.com",
    },
  },
  {
    name: "Centro de acopio, Cali",
    reference: "Coliseo del sur, bodega 3",
    lat: 3.4372,
    lng: -76.5225,
    items: [
      { itemKey: "guantes", quantity: 400, unit: "UNIDADES" },
      { itemKey: "tapabocas", quantity: 1000, unit: "UNIDADES" },
      { itemKey: "herramientas", quantity: 50, unit: "UNIDADES", description: "Palas, picas y barras para remoción de escombros." },
      { itemKey: "panos_humedos", quantity: 250, unit: "UNIDADES" },
    ],
  },
  {
    name: "Corregimiento San Antonio, Timbío",
    reference: "Puesto de salud",
    lat: 2.3542,
    lng: -76.6845,
    money: {
      amountCop: 5000000,
      bankInfo: "Nequi 3012223344 a nombre de Comité de Emergencia San Antonio",
      contactName: "Jorge Andrés Muñoz",
      phoneNumber: "3012223344",
      email: "comite.sanantonio@example.com",
    },
  },
];

async function main() {
  const existing = await prisma.location.count();
  if (existing > 0) {
    console.log(`La base ya tiene ${existing} lugares. No se agregaron datos de ejemplo.`);
    return;
  }

  for (const entry of LOCATIONS) {
    const location = await prisma.location.create({
      data: {
        name: entry.name,
        reference: entry.reference,
        contactInfo: entry.contactInfo ?? null,
        lat: entry.lat,
        lng: entry.lng,
      },
    });

    if (entry.items?.length) {
      // El estado del punto: es la tabla que se ve y se edita.
      for (const item of entry.items) {
        await prisma.locationItem.create({
          data: {
            locationId: location.id,
            itemKey: item.itemKey,
            customName: item.customName ?? null,
            matchKey: buildMatchKey(item.itemKey, item.customName),
            unit: item.unit,
            needed: item.quantity,
          },
        });
      }

      await prisma.aidRequest.create({
        data: {
          locationId: location.id,
          type: "ARTICULOS",
          items: {
            create: entry.items.map((item) => ({
              itemKey: item.itemKey,
              customName: item.customName ?? null,
              matchKey: buildMatchKey(item.itemKey, item.customName),
              quantity: item.quantity,
              unit: item.unit,
              description: item.description ?? null,
            })),
          },
        },
      });
    }

    if (entry.money) {
      await prisma.aidRequest.create({
        data: {
          locationId: location.id,
          type: "DINERO",
          amountCop: entry.money.amountCop,
          bankInfo: entry.money.bankInfo,
          contactName: entry.money.contactName,
          phoneCountry: "+57",
          phoneNumber: entry.money.phoneNumber,
          contactEmail: entry.money.email,
        },
      });
    }
  }

  console.log(`Listo: ${LOCATIONS.length} lugares de ejemplo creados.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
