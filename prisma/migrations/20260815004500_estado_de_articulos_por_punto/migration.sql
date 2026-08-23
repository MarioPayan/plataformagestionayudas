-- CreateTable
CREATE TABLE "LocationItem" (
    "id" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "itemKey" TEXT NOT NULL,
    "customName" TEXT,
    "matchKey" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "needed" INTEGER NOT NULL DEFAULT 0,
    "obtained" INTEGER NOT NULL DEFAULT 0,
    "delivered" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LocationItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LocationItem_locationId_idx" ON "LocationItem"("locationId");

-- CreateIndex
CREATE UNIQUE INDEX "LocationItem_locationId_matchKey_unit_key" ON "LocationItem"("locationId", "matchKey", "unit");

-- AddForeignKey
ALTER TABLE "LocationItem" ADD CONSTRAINT "LocationItem_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Traslada el estado actual de cada punto a la tabla nueva, para que nada
-- de lo que hoy se ve en el mapa se pierda:
--   necesitado  = suma de los artículos solicitados
--   conseguido  = suma de los aportes registrados
--   entregado   = suma de los aportes marcados como ENTREGADO
INSERT INTO "LocationItem" (
    "id", "locationId", "itemKey", "customName", "matchKey", "unit",
    "needed", "obtained", "delivered", "createdAt", "updatedAt"
)
SELECT
    gen_random_uuid()::text,
    origen."locationId",
    MIN(origen."itemKey"),
    MIN(origen."customName"),
    origen."matchKey",
    origen."unit",
    SUM(origen."needed"),
    SUM(origen."obtained"),
    SUM(origen."delivered"),
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM (
    SELECT
        solicitud."locationId",
        articulo."itemKey",
        articulo."customName",
        articulo."matchKey",
        articulo."unit",
        articulo."quantity" AS "needed",
        0 AS "obtained",
        0 AS "delivered"
    FROM "RequestItem" articulo
    JOIN "AidRequest" solicitud ON solicitud."id" = articulo."requestId"

    UNION ALL

    SELECT
        aporte."locationId",
        articulo."itemKey",
        articulo."customName",
        articulo."matchKey",
        articulo."unit",
        0,
        articulo."quantity",
        CASE WHEN aporte."status" = 'ENTREGADO' THEN articulo."quantity" ELSE 0 END
    FROM "ContributionItem" articulo
    JOIN "Contribution" aporte ON aporte."id" = articulo."contributionId"
) AS origen
GROUP BY origen."locationId", origen."matchKey", origen."unit";
