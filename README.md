# Plataforma para la Gestión de Ayudas

Iniciativa ciudadana para gestionar estratégicamente las ayudas a los lugares
afectados tras el terremoto del 10 de agosto en Colombia.

La plataforma arranca con dos caminos:

- **Necesito ayuda** → busca el lugar por su nombre o márcalo en el mapa, y
  reporta qué artículos o qué monto en COP se necesitan. Los puntos ya creados
  se pueden corregir sin tocar las solicitudes ni los aportes registrados.
- **Quiero ayudar** → elige un punto del mapa y mira qué se necesita, qué se ha
  conseguido y qué se ha entregado. Con el código de actualización, esa misma
  tabla se corrige en el momento. Cada punto se puede compartir por separado
  con un enlace que lo abre ya seleccionado.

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
| `DATABASE_URL` | Conexión a Postgres (agrupada, para la aplicación). |
| `DIRECT_URL` | Conexión directa a Postgres; solo la usa `prisma migrate`. |
| `UPDATE_CODE` | Código para actualizar lo conseguido y entregado (por defecto `floreceremos`). |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Almacenamiento de las evidencias (fotos y videos). |
| `SUPABASE_STORAGE_BUCKET` | Nombre del bucket; por defecto `evidencias`. |
| `APP_BASE_URL` | URL pública; se usa para el callback de Google OAuth. |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Llave de la **Google Maps JavaScript API**. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Credenciales de Google OAuth. |

**Mapa:** con la llave de Google Maps configurada, la plataforma usa Google Maps
(zoom in/out, arrastre, pines de la base de datos). Si la llave no está o falla
la carga, cae automáticamente en un mapa de respaldo con OpenStreetMap para que
la plataforma nunca quede inutilizable.

**Búsqueda de lugares:** el buscador que aparece sobre el mapa usa Nominatim
(OpenStreetMap) a través de `/api/geocode`. No necesita llave ni configuración.
Va por el servidor para cumplir la política de uso de Nominatim, que pide
identificar la aplicación y no abusar del servicio; si algún día el volumen
crece, conviene montar una instancia propia de Nominatim o pasar a un servicio
pago.

**Registro:** el botón "Continuar con Google" funciona cuando existen
`GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` (URI de redirección autorizada:
`{APP_BASE_URL}/api/auth/google/callback`). Siempre queda disponible el ingreso
con correo como alternativa.

---

## Cómo se cruza la información

Todo gira alrededor de un punto del mapa (`Location`). Cada punto tiene una
tabla de artículos (`LocationItem`) que es **la fuente de verdad** de lo que se
ve en "Quiero ayudar":

```
Location (pin en el mapa)
├── LocationItem[]    ← la tabla que se ve y se edita
│     itemKey · matchKey · unit
│     needed     ¿Qué se necesita?
│     obtained   ¿Qué se ha conseguido?
│     delivered  ¿Qué se ha entregado?
│     note       Descripción de lo conseguido/entregado (tooltip)
│   + comments   Comentarios generales de la entrega (en Location)
│
├── AidRequest[]      ← historial del flujo "Necesito ayuda"
│   ├── type = ARTICULOS → RequestItem[] (suma a `needed` al crearse)
│   └── type = DINERO    → amountCop + datos bancarios y de contacto
│
└── Contribution[]    ← aportes en dinero, con su estado
```

- `matchKey` normaliza el artículo para que las filas cuadren: los del catálogo
  cruzan por su llave (`agua`, `panales`…) y los escritos a mano por su nombre
  normalizado (`otro:cuerdas de nylon`). Junto con la unidad (Unidades /
  Kilogramos) identifican cada fila de la tabla.
- Crear una solicitud desde "Necesito ayuda" suma a `needed`; de ahí en
  adelante manda la tabla, para que quien coordina pueda corregir las cifras
  sin pelear con sumas automáticas.
- El color del pin refleja el estado: 🔴 falta ayuda · 🟡 parcial · 🟢 completo.
  Artículos y dinero se evalúan por separado (no se suman unidades con pesos).

### Actualizar lo conseguido y lo entregado

Registrarse para marcar una entrega generaba demasiada fricción y las entregas
dejaban de reportarse. Ahora, en "Quiero ayudar", el botón **"Actualizar ayudas
conseguidas o entregadas"** pide un código y abre la tabla del punto para
editarla directamente: cambiar cantidades, describir lo conseguido, agregar
artículos y eliminar filas.

El código por defecto es `floreceremos` y se cambia con la variable de entorno
`UPDATE_CODE`. Se comprueba **en el servidor** (`src/lib/updateCode.ts`), tanto
al abrir la tabla como al guardar, para que no viaje dentro del JavaScript que
descarga el navegador.

Junto a la tabla se guardan los **comentarios** del punto: lo que aplica a toda
la entrega (cómo llegó la ayuda, quién la recibió, qué quedó pendiente), a
diferencia de la descripción de cada artículo. Se muestran a todo el mundo
debajo de la tabla.

**Las tres cantidades son independientes a propósito.** La plataforma no impide
que lo conseguido supere lo necesitado, ni que lo entregado supere lo
conseguido: en una emergencia eso pasa de verdad — llega un camión sin avisar,
alguien entrega de su propio bolsillo. Quien actualiza explica el porqué en la
descripción o en los comentarios. Lo único que se sigue validando es que haya
un artículo elegido, que los números sean enteros positivos y que no se repita
el mismo artículo con la misma unidad en dos filas.

Al guardar, la tabla enviada reemplaza la del punto dentro de una transacción:
si algo falla, el punto queda exactamente como estaba y la pantalla dice qué
corregir (fila y columna).

### Evidencias de las entregas

Cada punto admite hasta **10 fotos o videos**. Las fotos aceptan hasta 10 MB y
los videos hasta 50 MB (cerca de un minuto grabado con un celular), en JPG, PNG,
WEBP, HEIC, GIF, AVIF, MP4, MOV, WEBM, MKV, AVI y 3GP.

Antes de subir, el navegador **reduce las fotos** a 1920 px de lado mayor: una
foto de celular pasa de varios megas a menos de uno, sin que se note en
pantalla. Si el navegador no puede abrir el archivo (pasa con algunos HEIC de
iPhone), se sube tal cual.

El archivo viaja **del navegador directo a Supabase**, no a través de la
plataforma: las funciones de Vercel rechazan peticiones de más de 4,5 MB, así
que un video nunca podría pasar por ahí. El servidor solo firma el permiso de
subida (comprobando el código, el tipo, el tamaño y el tope de 10) y guarda la
ruta del archivo.

Cada archivo se puede **descargar** desde la tabla de actualizar y desde el
mapa, y **eliminar** (con confirmación) desde la tabla de actualizar.

**Configuración, una sola vez:**

1. En *Project Settings → API* de Supabase: copia la **Project URL** (se ve como
   `https://xxxxx.supabase.co`, no la del pooler de la base de datos) y la clave
   **service_role** (no la `anon`).
2. Ponlas en `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`, tanto en el `.env`
   local como en las variables de entorno de Vercel. **Vercel necesita un
   despliegue nuevo** para que las variables entren en efecto.

El bucket no hay que crearlo a mano: si no existe, la plataforma lo crea público
la primera vez que alguien sube algo. Si prefieres crearlo tú, que sea en
*Storage → New bucket* con el nombre `evidencias` y marcado **Public**.

La clave `service_role` da acceso total al proyecto: va solo en el servidor,
nunca en el navegador ni en el repositorio. Mientras no esté configurada, la
plataforma funciona igual y la sección de evidencias avisa que falta ese paso.

`SUPABASE_URL` admite la dirección con o sin rutas de API pegadas al final
(`.../rest/v1`, `.../auth/v1`): se queda solo con el dominio del proyecto.

**Si una subida falla**, en pantalla aparece un mensaje corriente —quien está
subiendo una foto no puede resolver un problema de configuración— y el motivo
técnico queda en el registro del servidor (en Vercel, *Logs*). Para revisar la
configuración sin leer registros existe `POST /api/almacenamiento` con
`{"code": "<código de actualización>"}`: responde con una lista de qué está
bien y qué falta (variables, bucket, si es público, permiso de subida).

Las evidencias se **descargan y eliminan** solo desde la tabla de actualizar,
que ya está detrás del código. En el mapa se ven, nada más.

## Estructura

```
prisma/schema.prisma            Modelo de datos
src/lib/catalog.ts              Catálogo de artículos con íconos + llaves de cruce
src/lib/aggregate.ts            Cálculo de necesitado / conseguido / entregado
src/lib/updateCode.ts           Código de actualización (solo servidor)
src/components/UpdateAidTable   Tabla editable de un punto
src/lib/evidence.ts             Reglas de fotos y videos (cliente y servidor)
src/lib/storage.ts              Supabase Storage (solo servidor)
src/lib/format.ts               Formatos compartidos con el navegador
src/lib/auth.ts                 Sesiones, Google OAuth y asociación de aportes
src/lib/payload.ts              Validaciones del servidor
src/components/map/             Mapa (Google Maps + respaldo OpenStreetMap)
src/components/map/PlaceSearch  Búsqueda de lugares por nombre (Nominatim)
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

## Quién puede editar

La plataforma no pide cuenta para reportar una necesidad ni para corregir un
punto: cualquiera puede crear un punto en el mapa y cualquiera puede cambiar su
nombre, su referencia y su información de contacto. Es lo que la hace usable en
una emergencia, donde pedir registro deja gente por fuera.

Las cifras de conseguido y entregado sí están detrás del código de
actualización, porque de ellas depende la trazabilidad.

El costo es que alguien podría cambiar el contacto de un punto ajeno. El
historial de solicitudes y aportes nunca se modifica desde la interfaz, así que
el daño posible se limita a los datos del punto. Si el uso crece, el siguiente
paso natural es pedir también un código para crear y editar puntos.

---

¿Tienes ideas para mejorar? Escríbenos por
[WhatsApp](https://wa.me/573012712450).
