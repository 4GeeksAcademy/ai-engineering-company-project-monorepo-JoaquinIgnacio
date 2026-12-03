# Hito 3 — Talent Pipeline Tracker

Interfaz interna para apoyar a **Operaciones de Selección** de Nexova Solutions con una vista de consulta conectada a Talent Tracker API. «Asistente de Dirección», Valencia, es el contexto narrativo del caso; la API de pruebas es centralizada y compartida por varios contextos, y no tiene identificador ni filtro documentado de vacante.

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
- El GET de exploración devolvió candidaturas con distintos valores de puesto. La API documenta filtros por estado, etapa y texto (nombre/email), pero no un filtro de vacante/puesto. Conforme a la aclaración del encargo, el mock es compartido entre contextos: este listado presenta todas las candidaturas recuperadas, independientemente del puesto. No se usa un filtro exclusivo por «Asistente de Dirección» ni se inventa un identificador de vacante.
- OpenAPI no enumera status/stage en `RecordOut` ni en `RecordPatch` (los describe como `string`); los valores permitidos se contrastaron con filtros de GET y con la tabla de dominio del briefing del hito.
- OpenAPI identifica `HTTPValidationError` para 422, pero no documenta respuestas de error 404/5xx ni todas las respuestas de éxito. El cliente preserva el payload de error observado y el status HTTP.
- No se documenta autenticación en OpenAPI y no se envió credencial alguna en GET.
- La API permitió desde Codespaces respuestas 200 de OpenAPI, lista, detalle y notas. También se observaron cabeceras CORS que permiten `GET` y `content-type`. La prueba usó un origen ficticio para inspeccionar CORS; no demuestra accesibilidad desde cada URL de preview real. Si el navegador bloqueara solicitudes desde el origen concreto, la solución compatible es un Route Handler de Next.js como proxy del lado servidor; no sustituir los datos de la API por mocks.

## Contrato consultado

Base: `https://playground.4geeks.com/tracker/api/v1`; documentación: [Swagger UI](https://playground.4geeks.com/tracker/api/v1/docs), especificación OpenAPI 3.1 disponible en `/openapi.json`.

### Candidaturas

`RecordCreate` requiere `full_name: string`, `email: string` (formato email), `phone: string`, `position: string` y `experience_years: number`. `linkedin_url` y `cv_url` son opcionales en la petición y aceptan string o `null`. OpenAPI no declara límites de longitud, rangos de experiencia ni validaciones adicionales. `POST /records` devuelve 201 con `RecordOut`; `PUT /records/:id` usa el mismo `RecordCreate` requerido para reemplazo y devuelve 200 con `RecordOut`. `PATCH /records/:id` acepta de forma opcional los campos `status` y `stage` (strings; el contrato permite `null` por su `anyOf`) y devuelve 200 con `RecordOut`.

`RecordOut` requiere: `id: string`, `full_name: string`, `email: string`, `phone: string`, `position: string`, `linkedin_url: string | null`, `cv_url: string | null`, `status: string`, `stage: string`, `experience_years: number`, `notes_count: integer`, `applied_at: string` y `updated_at: string`. Las fechas no se especifican como `date-time` en OpenAPI aunque las muestras GET usan ISO 8601.

`GET /records` acepta filtros opcionales `status`, `stage`, `search` (nombre/email), `page` (mínimo 1, default 1) y `limit` (mínimo 1, default 20; OpenAPI indica que no hay máximo). La respuesta observada fue `{ total: number, page: number, limit: number, data: CandidateRecord[] }`; el total cambia porque el playground es compartido y mutable, no se trata como constante.

### Notas

- `GET /records/:id/notes`: devuelve `{ data: [{ id, record_id, content, created_at }], meta: { total } }` según consulta real. Cada identificador y fecha es string; `content` es string.
- `POST /records/:id/notes`: cuerpo `NoteCreate` requerido con `content: string` de longitud mínima 1; responde 201. No se documenta el schema del cuerpo de respuesta, por lo que tras el éxito la UI vuelve a cargar las notas mediante GET y no presupone una nota en la respuesta.
- `DELETE /records/:id/notes/:note_id`: requiere ambos IDs en path y responde 204 sin cuerpo.

Los endpoints documentan 422 para errores de validación. `HTTPValidationError.detail` es un array de `{ loc: (string | integer)[], msg: string, type: string }`.

### Resumen de operaciones documentadas y de esta base

| Operación                            | Contrato documentado                                                                 | Preparación actual                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| `GET /records`                       | filtros y paginación; schema de respuesta omitido                                    | Implementada en cliente tipado                                       |
| `GET /records/:id`                   | ID string; schema de respuesta omitido                                               | Implementada en cliente tipado                                       |
| `POST /records`                      | `RecordCreate` requerido; 201 `RecordOut`                                            | Creación implementada en cliente y formulario                        |
| `PUT /records/:id`                   | `RecordCreate` requerido; 200 `RecordOut`                                            | Edición general habilitada; preservación observada en ensayo aislado |
| `PATCH /records/:id`                 | `RecordPatch` opcional: status y/o stage; 200 `RecordOut`, 422 `HTTPValidationError` | Estado y etapa actualizables desde detalle                           |
| `GET /records/:id/notes`             | ID string; schema omitido                                                            | Implementada en cliente tipado                                       |
| `POST /records/:id/notes`            | contenido requerido; 201                                                             | Crear nota desde el detalle                                          |
| `DELETE /records/:id/notes/:note_id` | IDs string; 204                                                                      | Eliminar nota con confirmación desde detalle                         |

La creación usa `POST /records`; editar datos generales usa `PUT /records/:id`; las actualizaciones de flujo usan `PATCH /records/:id`, enviando exclusivamente `{ status }` o `{ stage }`. La secuencia experimental de PUT documentada abajo usó exclusivamente un registro de prueba creado para esta verificación y lo eliminó al terminar. Los tests automáticos reemplazan `fetch` con mocks.

OpenAPI se consultó mediante GET a `/openapi.json`: `PUT /records/{id}` tiene resumen `Replace Record`, recibe `RecordCreate` completo y devuelve `RecordOut`. `RecordCreate` no contiene `status`, `stage` ni notas y la especificación no define semántica de persistencia para ellos. Para resolver la incertidumbre se ejecutó, con autorización del usuario, una única secuencia de laboratorio en el playground compartido con un registro académico ficticio propio: POST de creación (201), PATCH de estado y etapa (200), POST de nota (201), snapshots GET del registro/notas, PUT de datos generales (200), y GET posterior. En esa observación status `in_progress`, stage `technical_interview`, la nota (ID/contenido/fecha/conteo) y `applied_at` permanecieron iguales; cambiaron los datos de perfil solicitados y `updated_at`. Después la nota se eliminó (204), GET confirmó lista vacía, el registro se eliminó (204) y GET final confirmó 404. No hubo otros registros afectados. Esta evidencia empírica permite habilitar PUT en la UI, pero describe una prueba concreta y no constituye garantía contractual o prueba de todos los casos de nulabilidad/omitidos. No se usa PUT seguido de PATCH como mecanismo de restauración.

El primer POST del ensayo usó `@example.invalid` y fue rechazado por la API con 422 por dominio de email reservado; no creó registro. El ensayo válido usó dirección UUID ficticia `@example.com`. El registro y la nota quedaron limpiados como se describe arriba.

## Tecnologías y decisiones

- Next.js App Router 16, React 19 y TypeScript en modo estricto.
- Tailwind CSS v4.
- `fetch` nativo; no se añade Redux, Zustand, Jotai ni un gestor externo de estado.
- La variable `NEXT_PUBLIC_API_URL` configura el endpoint API. Es pública por diseño; no colocar credenciales en esta variable.
- `src/lib/api/client.ts` concentra lecturas GET, POST de registro/notas, PUT de edición, PATCH de estado/etapa, DELETE de notas, parámetros de filtros/paginación, errores HTTP tipados y normalización de la URL.
- Los valores TypeScript no inventan enums: estado y etapa usan los valores verificados de la tabla del briefing y filtros OpenAPI.
- La evidencia real de filtros GET y el ensayo autorizado de PUT se detallan arriba. El usuario confirma que completó satisfactoriamente las pruebas funcionales manuales del proyecto; las pruebas automatizadas de esta app usan `fetch` simulado.

## Estructura

```text
uis/talent-pipeline-tracker/
├── app/                         # Rutas App Router y composición
│   ├── page.tsx                 # Listado de candidaturas
│   ├── candidates/new/page.tsx  # Registro de candidatura
│   ├── candidates/[id]/page.tsx # Detalle dinámico de candidatura
│   ├── layout.tsx               # Layout y metadatos en español
│   └── globals.css              # Estilos globales Tailwind
├── src/
│   ├── components/candidates/   # Listado, detalle, flujo, registro y edición
│   ├── lib/api/client.ts        # Cliente API GET, POST, PUT, PATCH y DELETE de notas
│   ├── lib/candidates/          # Validación y acciones de actualización
│   └── types/models.ts          # Modelos y tipos del contrato API
├── public/                      # Recursos estáticos de Next
├── .env.example                 # Configuración API de ejemplo
├── package.json
└── README.md
```

La ruta dinámica utiliza el ID de la candidatura devuelto por la API. Los `params` se resuelven bajo `Suspense`, compatible con Next.js 16 y Cache Components.

## Configuración y ejecución

Desde esta carpeta:

```bash
npm install
cp .env.example .env.local
npm run dev
```

Configura la API en `.env.local` (o en el entorno del proceso):

```dotenv
NEXT_PUBLIC_API_URL=https://playground.4geeks.com/tracker/api/v1
```

Abre `http://localhost:3000`. El archivo `.env.local` está ignorado por Git y debe conservarse privado. La API verificada es pública y no requiere credenciales en el contrato consultado.

Comandos disponibles:

```bash
npx tsc --noEmit
npm run lint
npm run build
npm test
```

## Funcionalidades implementadas

### Listado, búsqueda, filtros y paginación

- Listado paginado de candidaturas, mostrando nombre, email, puesto, estado y etapa.
- Búsqueda por nombre/email y filtros por estado/etapa mediante `GET /records` con parámetros API. La URL conserva `search`, `status`, `stage`, `page` y `limit`; cambios de filtro reinician `page=1`, y la paginación conserva filtros y actualiza URL sin recarga completa.
- La vista consume una página API a la vez; los filtros se combinan en el servidor/API, no descargando y filtrando localmente todo el conjunto.
- Estados de carga, error con reintento y resultado vacío.
- Etiquetas visibles de estado y etapa reutilizadas desde la tabla del briefing; los valores internos crudos no se presentan como etiquetas.
- Actualización manual del listado mediante GET.

### Detalle y consulta de notas

- El nombre de cada candidatura enlaza a `/candidates/{id}` usando su ID real; el listado conserva solo los campos tabulares y no muestra notas.
- El detalle usa `GET /records/{id}` y muestra los campos del `RecordOut` real: contacto, puesto, experiencia, enlaces de perfil/CV, fechas, estado, etapa y contador de notas.
- Las notas se solicitan únicamente en el detalle con `GET /records/{id}/notes`. Se muestran contenido y fecha; la respuesta vacía presenta un estado sin notas.
- Carga, reintento y errores están diferenciados para el detalle y las notas. Un 404 de detalle se presenta como candidatura no encontrada y permite regresar al listado.
- Estado y etapa usan etiquetas españolas; no se muestran sus valores internos como etiquetas.
- En la etapa inicial, el alcance de notas fue estrictamente de lectura; su gestión se añadió posteriormente en Etapa 5B.

### Advertencia de lockfiles de Next/Turbopack

La app y el paquete raíz son proyectos npm independientes: el `package-lock.json` local resuelve `talent-pipeline-tracker` y sus dependencias; el lockfile raíz corresponde a `nexova-domain-models` y no declara dependencias runtime. Ambos lockfiles se conservan, sin regenerar ni eliminar el del otro proyecto. La guía instalada de Next.js recomienda acotar `turbopack.root` en monorepos; `next.config.ts` fija esa raíz a la carpeta de la app con una ruta derivada del propio archivo de configuración. El lockfile local se incluye para reproducir las dependencias de esta app.

### Creación de candidaturas

- El listado enlaza al formulario `/candidates/new`, que recoge los campos de `RecordCreate`.
- Validación local accesible de requeridos, email, experiencia numérica y URLs opcionales HTTP(S), sin imponer rangos no documentados; URLs vacías se envían como `null`.
- `POST /records` pasa por el cliente centralizado; el formulario bloquea dobles envíos, muestra errores API y éxito con navegación a detalle o listado.
- Tests locales con `fetch` mockeado y valores ficticios; no escriben en la API compartida.

### Edición de datos generales

- Formulario compartido de edición prellenado desde GET; valida antes de enviar, bloquea doble envío, informa error, PUT exitoso navega al detalle con App Router y cancelación vuelve al detalle sin guardar.
- `PUT /records/{id}` envía el `RecordCreate` completo, sin incluir estado/etapa/notas. La secuencia real descrita anteriormente confirmó la preservación de esos campos para el caso ensayado. No se implementa PUT seguido de PATCH para restaurar estado.
- Límites experimentales: no se ensayaron campos opcionales omitidos/null con PUT ni condiciones concurrentes; la especificación no formaliza las invariantes que se observaron.

`npm test` compila los módulos bajo prueba y ejecuta validaciones/payload/API simulada. También se usan `npx tsc --noEmit`, `npm run lint` y `npm run build`.

### Actualización de estado y etapa

- El detalle permite cambiar el estado y la etapa con selectores accesibles; las opciones muestran etiquetas en español y solo incluyen los valores permitidos por briefing/OpenAPI.
- Cada control envía su propio campo mediante `PATCH /records/{id}` y aplica el `RecordOut` retornado únicamente tras respuesta exitosa. Un valor sin cambios no genera solicitud; los controles se bloquean durante guardado para evitar duplicados.
- Los errores HTTP/validación y de conexión se informan sin alterar el valor anterior. Estado y etapa se pueden cambiar independientemente, sin reglas de transición inventadas.
- Los tests automatizados de escritura usan `fetch` simulado. El usuario confirma que las pruebas funcionales manuales, incluida la interacción de la aplicación, se completaron satisfactoriamente. El ensayo autorizado de PUT contra el playground está documentado arriba; no se atribuye a ese ensayo específico una prueba directa PATCH contra la API.

### Gestión de notas en detalle

- El formulario de notas existe únicamente en el detalle; valida contenido no vacío tras recortar espacios y envía `POST /records/{id}/notes` con `{ content }`.
- OpenAPI documenta 201 pero no el schema de respuesta POST. La UI vuelve a consultar `GET /records/{id}/notes` tras el éxito y no inventa un objeto de respuesta.
- Cada nota permite iniciar su eliminación mediante un diálogo accesible que pide confirmación explícita. Cancelar/cerrar no ejecuta DELETE; confirmar envía `DELETE /records/{id}/notes/{note_id}`, acepta 204 y recarga las notas.
- Las escrituras se serializan para evitar duplicados. Un fallo conserva la lista y el texto de nota; si la escritura tuvo éxito pero falla el GET posterior, se informa que la operación se completó y se puede actualizar la información sin invitar a repetir la escritura.
- Las pruebas automatizadas usan exclusivamente `fetch` simulado y cubren métodos, rutas/IDs codificados, payload, 422, 204, refresco, retención ante error y bloqueo de duplicados. Por separado, el ensayo real aislado de PUT documentado arriba sí escribió y luego limpió únicamente los datos de prueba propios; no afectó otros registros.

## Evidencia de consulta real de filtros

GETs de solo lectura al playground respondieron 200 para filtros separados y combinados. Observaciones: `status=received` devolvió total 67 y solo status received; `stage=pending` devolvió total 66 y solo etapa pending; ambos juntos con `page=1&limit=2` devolvieron 2 ítems recibidos/en espera; `search=NexovaNoMatch8b5c` devolvió total 0; `page=1&limit=1` y `page=2&limit=1` devolvieron páginas 1 y 2, una fila cada una, con total compartido 102 en esa consulta. El total y orden pueden cambiar al mutar el playground.

## Estado actual

**Hito 3 — consulta API con filtros URL, registro, edición de datos generales, actualización de estado/etapa y notas habilitados.** La API compartida no ofrece filtro de vacante, por eso se muestran todas las candidaturas que resultan de las consultas. La edición general usa PUT y su preservación de status/stage/notas fue observada en una prueba propia, con limitaciones registradas. Las notas se gestionan solo desde detalle. No se implementa eliminación de candidaturas ni proxy CORS.

La validación automatizada final registrada para esta entrega es `npm test` (20/20), `npm run lint`, `npx tsc --noEmit` y `npm run build`; la validación manual funcional fue confirmada por el usuario. Ejecutar los comandos desde `uis/talent-pipeline-tracker/`.
