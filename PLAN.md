# Plan: publicar la plataforma como sitio estático en GitHub Pages

> ## ⚠️ Descartado — no se ejecutó
>
> **Fecha de la decisión:** 11 de agosto de 2026
> **En su lugar:** se desplegó la plataforma completa (con backend) en Vercel +
> Postgres en Supabase.
>
> ### Por qué
>
> El plan proponía llegar a la versión completa en dos pasos: primero el sitio
> estático, después recuperar el servidor. Al revisar el código, el paso
> intermedio resultó **más caro que el destino final**.
>
> De las cinco fases, cuatro son trabajo que habría que deshacer: reescribir
> `aggregate.ts` para leer de `data.ts`, cambiar los `fetch` de `HelpFlow.tsx`
> por importaciones, el `basePath` de Pages y el workflow de Actions. Lo único
> reutilizable sería `data.ts`, que duplica un `prisma/seed.ts` que ya existe.
>
> Y lo que se desmontaba era la parte barata: el backend completo son ~300
> líneas de rutas API, 109 de `auth.ts` y 119 de schema. Las ~2000 líneas caras
> —flujos, mapa, editores— nunca fueron el obstáculo para desplegar.
>
> Desplegar en Vercel costó lo mismo que habrían costado las cinco fases, y
> conservó el 100% de la funcionalidad.
>
> ### El riesgo que pesó más
>
> No era "nunca volver": el código sobrevive en git. Era la **deriva**. Si el
> sitio estático vivía un par de meses, la interfaz iba a evolucionar, y las
> rutas API recuperadas del historial habrían quedado escritas contra una
> versión de `HelpFlow` y `NeedHelpFlow` que ya no existiría. El código en git
> no se pudre, pero se desincroniza.
>
> ### Correcciones a lo que dice más abajo
>
> - La sección [Cómo recuperar las funciones completas](#cómo-recuperar-las-funciones-completas)
>   dice que migrar a Postgres es *"una línea de configuración"*. No lo es: el
>   `migration.sql` estaba generado para SQLite (`REAL`, `DATETIME`), y hubo que
>   regenerarlo para Postgres (`DOUBLE PRECISION`, `TIMESTAMP(3)`). También hizo
>   falta un `directUrl` en el schema, porque el pooler de Supabase no soporta
>   el DDL de las migraciones.
> - El plan apunta a `mariopayan.github.io`; este repositorio es
>   `Nacho-col/plataformagestionayudas1`. El `basePath` de la Fase 4 habría
>   provocado 404 en todos los CSS y JS.
>
> ### Lo que sigue vigente
>
> La sección [Riesgos a revisar antes de publicar](#riesgos-a-revisar-antes-de-publicar)
> aplica igual con servidor: `/api/locations/[id]` devuelve `bankInfo`,
> `contactName`, `contactPhone` y `contactEmail` sin autenticación. **Decisión
> del equipo: estos datos serán públicos de forma deliberada.**
>
> El resto del documento se conserva sin cambios, como registro del análisis.

---

**Estado:** propuesta, pendiente de aprobación
**Objetivo:** tener la plataforma en línea hoy, sin base de datos ni servidor, en
`https://mariopayan.github.io/plataformagestionayudas`.

El alcance de este plan es **solo la conversión a sitio estático**. Las funciones que
dependen de un servidor (registro de necesidades, compromisos de aporte, cuentas de
usuario) se congelan; la sección [Qué se pierde](#qué-se-pierde) explica el impacto y
[Cómo recuperarlo](#cómo-recuperar-las-funciones-completas) el camino de vuelta.

---

## Decisión de fondo: no migrar a Vite

La idea original era rehacer el proyecto en Vite. **No hace falta.** Next.js ya genera
un sitio estático con `output: "export"`, y el resultado es el mismo HTML/JS que
produciría Vite.

Lo que ahorramos al no migrar:

| Migrar a Vite | Exportar el Next actual |
|---|---|
| Rehacer el enrutamiento de 5 páginas | Se queda igual |
| Reescribir `layout.tsx` (97 líneas) | Solo se quita 1 llamada |
| Reemplazar todos los `next/link` | Se quedan igual |
| Rehacer `metadata` / `viewport` | Se quedan igual |
| Reconectar Tailwind v4 + PostCSS | Se queda igual |
| ~1 día | ~1 hora |

La razón de fondo: las páginas casi no tocan el servidor. `necesito-ayuda/page.tsx` y
`quiero-ayudar/page.tsx` tienen 13 y 14 líneas — son envoltorios delgados sobre
componentes de cliente. Toda la interfaz real (los flujos, el mapa, los editores de
artículos: ~2000 líneas) ya corre en el navegador y no se toca.

Toda la dependencia del servidor son dos llamadas: `getLocationPins()` y
`getSessionUser()`.

---

## Fases

### Fase 1 — Datos fijos en el código

El objetivo es que `lib/aggregate.ts` conserve **las mismas firmas de función**, pero
leyendo de un archivo en vez de Prisma. Así las páginas y los componentes no cambian.

- [ ] Crear `src/lib/data.ts` con el arreglo de ubicaciones, usando `prisma/seed.ts`
      como punto de partida (ya trae Popayán, Silvia y Cali con artículos y montos
      reales de ejemplo).
- [ ] En `src/lib/aggregate.ts`, reemplazar las 3 consultas de Prisma (líneas 66, 145)
      por lecturas de `data.ts`. **Conservar** toda la lógica de agregación
      (`bucketOf`, los tipos `ItemSummary` / `MoneySummary` / `LocationDetail`, y
      `formatCop`) — es cálculo puro y sigue sirviendo igual.
- [ ] Mantener `getLocationDetail()` y `getLocationPins()` con la misma firma para no
      tocar las páginas.
- [ ] Verificar que `lib/catalog.ts` y `lib/payload.ts` quedan intactos (no importan
      Prisma; son lógica pura).

### Fase 2 — Quitar el servidor

- [ ] `src/app/layout.tsx`: quitar `getSessionUser()` y dejar fija la navegación sin
      sesión (quitar el enlace "Entrar" / "Mi perfil").
- [ ] `src/app/necesito-ayuda/page.tsx` y `src/app/quiero-ayudar/page.tsx`: quitar
      `export const dynamic = "force-dynamic"` (es incompatible con la exportación
      estática).
- [ ] `src/app/quiero-ayudar/page.tsx`: quitar `getSessionUser()` y pasar
      `isLoggedIn={false}`.
- [ ] `src/components/flows/HelpFlow.tsx`: reemplazar los 2 `fetch` de lectura
      (`/api/locations` en la línea 41 y `/api/locations/[id]` en la 51) por
      importaciones directas de `lib/aggregate.ts`. Ahora el módulo es código plano,
      así que se puede importar desde el cliente.
- [ ] Desactivar los 3 `fetch` de escritura — ver [Qué se pierde](#qué-se-pierde) para
      decidir qué se pone en su lugar.

### Fase 3 — Borrar lo que ya no aplica

- [ ] `src/app/api/` (9 rutas)
- [ ] `prisma/` completo y las dependencias `prisma` + `@prisma/client` de
      `package.json`, junto con el script `postinstall` y los `db:*`
- [ ] `src/lib/prisma.ts`, `src/lib/auth.ts`
- [ ] `src/app/entrar/`, `src/app/perfil/`
- [ ] `src/components/RegisterPanel.tsx`, `src/components/ProfileTabs.tsx`
- [ ] Limpiar `.env.example`: sin base de datos ni OAuth, solo queda
      `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`

### Fase 4 — Configurar la exportación

- [ ] En `next.config.ts` agregar:
      ```ts
      output: "export",
      basePath: "/plataformagestionayudas",
      images: { unoptimized: true },
      ```
      El `basePath` es obligatorio porque el sitio no vive en la raíz del dominio sino
      en `mariopayan.github.io/plataformagestionayudas`. Sin él, todos los CSS y JS
      dan 404.
- [ ] Agregar `public/.nojekyll` (evita que GitHub ignore la carpeta `_next/`).
- [ ] Correr `npm run build` y confirmar que se genera `out/` sin errores.
- [ ] Revisar localmente con `npx serve out` que el mapa carga y que se puede navegar
      entre las 3 páginas.

### Fase 5 — Desplegar

- [ ] Crear `.github/workflows/deploy.yml` con el flujo estándar de Pages:
      `actions/configure-pages` → `npm ci && npm run build` →
      `actions/upload-pages-artifact` (con `path: out`) → `actions/deploy-pages`.
- [ ] En **Settings → Pages** del repositorio, poner *Source: GitHub Actions*.
- [ ] Hacer push a `main` y confirmar que el sitio queda publicado.
- [ ] Si se usa Google Maps: restringir la llave de API por dominio HTTP referrer a
      `mariopayan.github.io/*`, porque en un sitio estático la llave queda visible en
      el navegador. Si no, la plataforma ya cae automáticamente en el mapa de respaldo
      con OpenStreetMap, que no necesita llave.

---

## Qué se pierde

Cuatro caminos de escritura desaparecen al no haber servidor:

| Función | Dónde está hoy |
|---|---|
| Registrar una necesidad | `NeedHelpFlow.tsx:108` |
| Comprometer un aporte | `HelpFlow.tsx:80` |
| Marcar un aporte como entregado | `ProfileTabs.tsx:107` |
| Crear cuenta / entrar | `RegisterPanel.tsx:32` |

Lo que queda es **un mapa de solo lectura** con datos que alguien escribe a mano en el
repositorio. En la práctica esto significa que el equipo se vuelve el canal de
entrada: las necesidades se reciben por WhatsApp o teléfono, y alguien las agrega a
`src/lib/data.ts` y hace push. Cada actualización de datos es un commit.

Para una plataforma que responde a un terremoto, conviene decidir esto a conciencia y
no descubrirlo después del lanzamiento. Sirve para salir hoy; no sirve para escalar.

### Alternativa para no perder la recepción de datos

En vez de simplemente desactivar los botones de "registrar necesidad" y "comprometer
aporte", pueden abrir WhatsApp con un mensaje prellenado (el número ya está en
`layout.tsx`: `wa.me/573012712450`). Se mantiene el sitio 100% estático, no hay
backend, y las solicitudes siguen llegando a un canal que ya existe y que la gente ya
sabe usar.

Un formulario de Google es la otra opción: la gente llena el formulario, ustedes
exportan la hoja a JSON y lo pegan en `data.ts`.

---

## Riesgos a revisar antes de publicar

- **Los datos de contacto quedan públicos.** En un sitio estático, todo `data.ts` se
  descarga al navegador. Los campos `bankInfo`, `contactName`, `contactPhone` y
  `contactEmail` de `MoneySummary` quedan legibles para cualquiera, incluyendo
  buscadores y raspadores. Hoy en `seed.ts` son datos de ejemplo; **antes de cargar
  datos reales de comunidades afectadas hay que decidir** qué se publica y qué no
  (por ejemplo: dejar la cuenta bancaria pero no el teléfono personal).
- **Datos desactualizados.** Sin base de datos no hay "en tiempo real": lo que ve la
  gente es lo del último commit. Vale la pena poner en la página la fecha de la última
  actualización para no inducir a error sobre necesidades ya cubiertas.
- **Sin control de acceso.** Cualquiera puede leer todo. No publiquen nada que no
  pueda ser público.

---

## Cómo recuperar las funciones completas

Este plan no cierra puertas: la lógica de negocio (`catalog.ts`, `payload.ts`, la
agregación de `aggregate.ts`) y toda la interfaz sobreviven intactas. El commit
inicial con la versión completa queda en el historial de git, así que las rutas de API
y el esquema de Prisma se pueden recuperar cuando haga falta.

Cuando la recepción manual de datos deje de dar abasto, el camino es desplegar en
Vercel (plan gratuito, misma empresa que Next.js, se conecta al repositorio) y cambiar
el `provider` de SQLite a Postgres en `prisma/schema.prisma`. Es una línea de
configuración más la variable `DATABASE_URL`.
