# Hito 3 — Talent Pipeline Tracker

Interfaz interna en preparación para apoyar a **Operaciones de Selección** de Nexova Solutions en el seguimiento de candidaturas del proceso de **Asistente de Dirección**, para la sede de Valencia. El objetivo del hito es sustituir la visibilidad dispersa en hojas de cálculo por una experiencia de consulta y gestión conectada al contrato real de Talent Tracker API.

> El briefing (`BRIEFING.md`) nombra a Elena Vargas, L&D Manager, como solicitante del proyecto; el contexto empresarial identifica a **Javier Almeida** como responsable de **Operaciones de Selección**. Elena dirige Formación Corporativa. Se documentan ambos hechos sin cambiar los responsables definidos en el contexto.

## Contexto de Nexova y dominio

Según `CONTEXT.md`, Javier Almeida gestiona un equipo de 40 consultores de selección. El proceso descrito cubre el briefing, la criba de CVs, las entrevistas y la contratación final. El caso de uso de este hito corresponde a candidaturas para Asistente de Dirección, en Valencia, con experiencia en asistencia ejecutiva, gestión de agenda y viajes, e inglés y español profesionales.

El contrato API y la tabla de dominio del briefing del hito establecen estos valores; deben mostrarse en español en la UI:

| Campo  | Valor API             | Etiqueta UI           |
| ------ | --------------------- | --------------------- |
| Estado | `received`            | Recibida              |
| Estado | `in_progress`         | En proceso            |
| Estado | `selected`            | Seleccionada          |
| Estado | `discarded`           | Descartada            |
| Etapa  | `pending`             | Pendiente de revisión |
| Etapa  | `review`              | En revisión           |
| Etapa  | `personal_interview`  | Entrevista personal   |
| Etapa  | `technical_interview` | Entrevista técnica    |
| Etapa  | `offer_presented`     | Oferta presentada     |

### Diferencias y limitaciones observadas

- El OpenAPI declara `GET /records` como schema de respuesta vacío (`{}`), pero una consulta GET real devuelve `{ total, page, limit, data }`. El `data` real incluye objetos de candidatura con campos `notes` y `notes_count`; el schema `RecordOut` publicado no incluye el campo `notes`.
- `GET /records/:id` tiene respuesta sin schema en OpenAPI; la consulta real devolvió un objeto detalle sin `notes` y con `notes_count`.
- `GET /records/:id/notes` tampoco tiene schema publicado. La respuesta comprobada fue `{ data: CandidateNote[], meta: { total } }`.
- El GET de exploración devolvió candidaturas con distintos valores de puesto, no solo «Asistente de Dirección». La API documenta filtros por estado, etapa y texto (nombre/email), pero no un filtro de vacante/puesto. Por tanto, la interfaz no debe asumir que `GET /records` ya está limitado al proceso de Nexova; habrá que confirmar cómo separar estos registros antes de construir el listado de producción.
- OpenAPI no enumera status/stage en `RecordOut` ni en `RecordPatch` (los describe como `string`); los valores permitidos se contrastaron con filtros de GET y con la tabla de dominio del briefing del hito.
- OpenAPI identifica `HTTPValidationError` para 422, pero no documenta respuestas de error 404/5xx ni todas las respuestas de éxito. El cliente preserva el payload de error observado y el status HTTP.
- No se documenta autenticación en OpenAPI y no se envió credencial alguna en GET.
- La API permitió desde Codespaces respuestas 200 de OpenAPI, lista, detalle y notas. También se observaron cabeceras CORS que permiten `GET` y `content-type`. La prueba usó un origen ficticio para inspeccionar CORS; no demuestra accesibilidad desde cada URL de preview real. Si el navegador bloqueara solicitudes desde el origen concreto, la solución compatible es un Route Handler de Next.js como proxy del lado servidor; no sustituir los datos de la API por mocks.

## Contrato consultado

Base: `https://playground.4geeks.com/tracker/api/v1`; documentación: [Swagger UI](https://playground.4geeks.com/tracker/api/v1/docs), especificación OpenAPI 3.1 disponible en `/openapi.json`.

### Candidaturas

`RecordCreate` requiere `full_name: string`, `email: string` (formato email), `phone: string`, `position: string` y `experience_years: number`. `linkedin_url` y `cv_url` son opcionales en la petición y aceptan string o `null`. OpenAPI no declara límites de longitud, rangos de experiencia ni validaciones adicionales. `POST /records` devuelve 201 con `RecordOut`; `PUT /records/:id` usa el mismo `RecordCreate` requerido para reemplazo y devuelve 200 con `RecordOut`. `PATCH /records/:id` acepta de forma opcional los campos `status` y `stage` (strings; el contrato permite `null` por su `anyOf`) y devuelve 200 con `RecordOut`.

`RecordOut` requiere: `id: string`, `full_name: string`, `email: string`, `phone: string`, `position: string`, `linkedin_url: string | null`, `cv_url: string | null`, `status: string`, `stage: string`, `experience_years: number`, `notes_count: integer`, `applied_at: string` y `updated_at: string`. Las fechas no se especifican como `date-time` en OpenAPI aunque las muestras GET usan ISO 8601.

`GET /records` acepta filtros opcionales `status`, `stage`, `search` (nombre/email), `page` (mínimo 1, default 1) y `limit` (mínimo 1, default 20; OpenAPI indica que no hay máximo). La respuesta observada fue `{ total: number, page: number, limit: number, data: CandidateRecord[] }` con 101 registros totales en la consulta de exploración. No se infiere que esa cantidad sea constante.

### Notas

- `GET /records/:id/notes`: devuelve `{ data: [{ id, record_id, content, created_at }], meta: { total } }` según consulta real. Cada identificador y fecha es string; `content` es string.
- `POST /records/:id/notes`: cuerpo `NoteCreate` requerido con `content: string` de longitud mínima 1; responde 201. No se documenta el schema del cuerpo de respuesta.
- `DELETE /records/:id/notes/:note_id`: requiere ambos IDs en path y responde 204 sin cuerpo.

Los endpoints documentan 422 para errores de validación. `HTTPValidationError.detail` es un array de `{ loc: (string | integer)[], msg: string, type: string }`.

### Resumen de operaciones documentadas y de esta base

| Operación                            | Contrato documentado                              | Preparación actual                           |
| ------------------------------------ | ------------------------------------------------- | -------------------------------------------- |
| `GET /records`                       | filtros y paginación; schema de respuesta omitido | Implementada en cliente tipado               |
| `GET /records/:id`                   | ID string; schema de respuesta omitido            | Implementada en cliente tipado               |
| `POST /records`                      | `RecordCreate` requerido; 201 `RecordOut`         | Tipos definidos; no hay función de escritura |
| `PUT /records/:id`                   | `RecordCreate` requerido; 200 `RecordOut`         | Tipos definidos; no hay función de escritura |
| `PATCH /records/:id`                 | campos opcionales status/stage; 200 `RecordOut`   | Tipo definido; no hay función de escritura   |
| `GET /records/:id/notes`             | ID string; schema omitido                         | Implementada en cliente tipado               |
| `POST /records/:id/notes`            | contenido requerido; 201                          | Tipo definido; no hay función de escritura   |
| `DELETE /records/:id/notes/:note_id` | IDs string; 204                                   | No implementada                              |

En esta etapa no se realizaron llamadas `POST`, `PUT`, `PATCH` ni `DELETE` y no se modificaron registros remotos.

## Tecnologías y decisiones

- Next.js App Router 16, React 19 y TypeScript en modo estricto.
- Tailwind CSS v4.
- `fetch` nativo; no se añade Redux, Zustand, Jotai ni un gestor externo de estado.
- La variable `NEXT_PUBLIC_API_URL` configura el endpoint API. Es pública por diseño; no colocar credenciales en esta variable.
- `src/lib/api/client.ts` concentra las lecturas GET, parámetros de filtros/paginación, errores HTTP tipados y normalización de la URL.
- Los valores TypeScript no inventan enums: estado y etapa usan los valores verificados de la tabla del briefing y filtros OpenAPI.

## Estructura

```text
uis/talent-pipeline-tracker/
├── app/                         # Rutas App Router y composición
│   ├── page.tsx                 # Página inicial de estado del hito
│   ├── layout.tsx               # Layout y metadatos en español
│   └── globals.css              # Estilos globales Tailwind
├── src/
│   ├── lib/api/client.ts        # Cliente centralizado y solo GET
│   └── types/models.ts          # Modelos y tipos del contrato API
├── public/                      # Recursos estáticos de Next
├── .env.example                 # Configuración API de ejemplo
├── package.json
└── README.md
```

La estructura puede ampliarse con `app/candidates/[id]/page.tsx`, `src/components/{candidates,layout,ui}/` y `src/hooks/` cuando los flujos aporten valor; no se crearon carpetas vacías ni componentes/formularios prematuramente.

## Configuración y ejecución

Desde esta carpeta:

```bash
npm install
cp .env.example .env.local
npm run dev
```

Abre `http://localhost:3000`. El archivo `.env.local` está ignorado por Git y debe conservarse privado. También puedes configurar `NEXT_PUBLIC_API_URL` como variable de entorno antes de iniciar. La API verificada es pública y no requiere credenciales en el contrato consultado.

Comandos disponibles:

```bash
npx tsc --noEmit
npm run lint
npm run build
```

## Funcionalidades previstas

- Listado de candidaturas con nombre, puesto, estado y etapa.
- Búsqueda por nombre/email y filtros por estado y etapa sin recarga de página.
- Paginación conectada a la API.
- Detalle del candidato y notas internas solo en esa vista.
- Crear/corregir candidaturas y actualizar estado/etapa según contrato.
- Añadir/eliminar notas según permisos y reglas que se confirmen.

## Estado actual

**Preparación técnica inicial.** Se inspeccionaron contexto, estructura, OpenAPI y respuestas GET; se definieron modelos de dominio y un cliente centralizado que solo expone GET. La pantalla actual describe el estado de la etapa y no carga todavía el listado. No hay formularios, estado global, gestión completa de candidaturas, proxy CORS ni escrituras a API.
