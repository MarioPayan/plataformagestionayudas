# Plataforma para la Gestión de Ayudas

Iniciativa ciudadana para gestionar estratégicamente las ayudas a los lugares
afectados tras el terremoto del 10 de agosto en Colombia.

La plataforma arranca con dos caminos:

- **Necesito ayuda** → marca un punto en el mapa y reporta qué artículos o qué
  monto en COP se necesitan.
- **Quiero ayudar** → elige un punto del mapa, mira qué se necesita, qué se ha
  comprometido y qué se ha entregado, y comprométete con un aporte.

---

## Puesta en marcha

```bash
npm install
cp .env.example .env      # ajusta las variables
npm run db:migrate        # crea la base de datos
npm run db:seed           # (opcional) datos de ejemplo
npm run dev               # http://localhost:3000
```

### Variables de entorno

| Variable | Para qué sirve |
| --- | --- |
| `DATABASE_URL` | Conexión a la base de datos (SQLite por defecto). |
| `APP_BASE_URL` | URL pública; se usa para el callback de Google OAuth. |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Llave de la **Google Maps JavaScript API**. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Credenciales de Google OAuth. |

**Mapa:** con la llave de Google Maps configurada, la plataforma usa Google Maps
(zoom in/out, arrastre, pines de la base de datos). Si la llave no está o falla
la carga, cae automáticamente en un mapa de respaldo con OpenStreetMap para que
la plataforma nunca quede inutilizable.

**Registro:** el botón "Continuar con Google" funciona cuando existen
`GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` (URI de redirección autorizada:
`{APP_BASE_URL}/api/auth/google/callback`). Siempre queda disponible el ingreso
con correo como alternativa.

---

## Cómo se cruza la información

Todo gira alrededor de un punto del mapa (`Location`). Ese punto es la llave que
correlaciona lo solicitado con lo aportado:

```
Location (pin en el mapa)
├── AidRequest        (flujo "Necesito ayuda")
│   ├── type = ARTICULOS → RequestItem[]  (itemKey, matchKey, cantidad, unidad, descripción)
│   └── type = DINERO    → amountCop + datos bancarios y de contacto
└── Contribution      (flujo "Quiero ayudar")
    ├── type = ARTICULOS → ContributionItem[] (itemKey, matchKey, cantidad, unidad)
    ├── type = DINERO    → amountCop
    └── status = COMPROMETIDO | ENTREGADO
```

- `matchKey` es la llave normalizada que permite sumar peras con peras: los
  artículos del catálogo cruzan por su llave (`agua`, `panales`…) y los escritos
  a mano cruzan por su nombre normalizado (`otro:cuerdas de nylon`). El cruce
  siempre respeta la unidad (Unidades / Kilogramos).
- **¿Qué se necesita?** = suma de `RequestItem.quantity`.
- **¿Qué se ha comprometido?** = suma de `ContributionItem.quantity`.
- **¿Qué se ha entregado?** = misma suma, restringida a aportes con
  `status = ENTREGADO`.
- Con el dinero pasa lo mismo, sumando `amountCop`.
- El color del pin refleja el estado: 🔴 falta ayuda · 🟡 parcial · 🟢 completo.
  Artículos y dinero se evalúan por separado (no se suman unidades con pesos).

Un aporte se guarda **antes** de que la persona se registre. Se le asigna un
`claimToken` que queda en una cookie y, al iniciar sesión, el aporte se asocia
automáticamente a su cuenta para que pueda marcarlo como entregado.

---

## Estructura

```
prisma/schema.prisma            Modelo de datos
src/lib/catalog.ts              Catálogo de artículos con íconos + llaves de cruce
src/lib/aggregate.ts            Cálculo de necesitado / comprometido / entregado
src/lib/auth.ts                 Sesiones, Google OAuth y asociación de aportes
src/lib/payload.ts              Validaciones del servidor
src/components/map/             Mapa (Google Maps + respaldo OpenStreetMap)
src/components/flows/           Flujos "Necesito ayuda" y "Quiero ayudar"
src/app/api/                    Endpoints REST
```

## Scripts

| Script | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` / `npm start` | Compilar y servir en producción |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Crear/actualizar la base de datos en desarrollo |
| `npm run db:deploy` | Aplicar migraciones en producción |
| `npm run db:seed` | Cargar datos de ejemplo |
| `npm run db:studio` | Explorar la base de datos |

## Pasar a Postgres

Para producción con varios usuarios simultáneos, cambia el provider en
`prisma/schema.prisma` a `postgresql`, apunta `DATABASE_URL` a la base y ejecuta
`npm run db:migrate`. El resto del código no cambia.

---

¿Tienes ideas para mejorar? Escríbenos por
[WhatsApp](https://wa.me/573012712450).
