# Nexova incident analysis backoffice

Interfaz interna en español para cargar un CSV de incidencias Nexova y explorar exclusivamente los agregados devueltos por la API FastAPI existente. No muestra filas originales, empresas, emails ni descripciones; no persiste el archivo ni las métricas en el navegador.

## Requisitos y puesta en marcha

- Node.js 22+ y npm.
- Backend API ejecutándose. Desde la raíz del monorepo, por ejemplo:

  ```bash
  .venv/bin/uvicorn services.api.app.main:app --reload --host 0.0.0.0 --port 8000
  ```

- En una segunda terminal:

  ```bash
  cd uis/backoffice
  cp .env.example .env.local  # opcional; editar solo si se usa URL absoluta
  npm ci --ignore-scripts --no-audit --no-fund --legacy-peer-deps
  npm run dev
  ```

Abre la URL que imprima Vite (localmente `http://localhost:5173`). Por defecto el navegador solicita rutas `/api/...` al mismo origen y el servidor de desarrollo Vite las reenvía a `http://127.0.0.1:8000`. Para otra dirección de backend durante desarrollo, configura `API_PROXY_TARGET` en el proceso que ejecuta Vite. Esto evita ampliar el CORS de FastAPI para el flujo de desarrollo, incluso en Codespaces.

La configuración CORS explícita del backend incluye los puertos locales 3000 y 5173. Si se configura `VITE_API_BASE_URL` para que el navegador llame directamente a un backend remoto, el origen exacto del frontend debe estar autorizado por ese backend; no uses comodines. Nunca pongas credenciales ni secretos en variables `VITE_*` (se incorporan al bundle público). Un proxy de producción, TLS, autenticación y autorización están fuera del alcance de este prototipo.

## Contrato de integración

La interfaz consume sin alterar el contrato de `services/api/app/incidents/schemas.py`:

- `POST /api/incidents/analyze`, multipart con el campo `file`; el navegador genera el boundary de `FormData`.
- `GET /api/incidents/results/export`, descarga `text/csv` como `results.csv`; el servidor responde 404 si aún no hay análisis exitoso.
- La forma tipada está en `src/types/analysis.ts`: métricas total/válido/inválido, breakdowns de categorías y estados con `{count, percentage}`, breakdown de causas y objeto `satisfaction`.

Presenta recuentos, porcentajes sobre válidos, distribución de satisfacción 1–5 y causas con valores positivos. Las causas pueden solaparse. No se hardcodean valores de la fixture.

## Privacidad y estados

- Máximo de subida: 5 MiB; se rechaza localmente una extensión distinta de `.csv` y archivos mayores antes de la petición. El backend aplica su validación autoritativa.
- `FormData` se envía directamente a la API; la UI no lee ni persiste el contenido. No usa localStorage, logging del CSV ni servicios externos de análisis.
- Tras iniciar una nueva petición se retiran resultados anteriores; un fallo no presenta agregados previos como si fueran del archivo nuevo. Se muestran progreso, mensajes seguros del backend, manejo de errores de red y posibilidad de reintentar.
- La exportación solo se habilita tras una respuesta de análisis satisfactoria. Se descargan únicamente los agregados producidos por el exporter compartido.
- El estado del backend es en memoria y pertenece a la última petición exitosa de ese proceso. No es multiusuario ni durable; despliegue de producción requiere diseñar identidad, aislamiento y acceso.

## Validación

```bash
npm test
npm run typecheck
npm run build
```

Los tests usan agregados sintéticos y `fetch` simulado, nunca envían la fixture original privada.

### Public-safe demo and screenshots

Load `../../scripts/incidents-nexova.csv` for manual end-to-end or visual demonstrations. This is the rubric-required public demo path; the CSV is completely synthetic, contains fictional companies/descriptions and reserved `.invalid` addresses, and has no real customer email or personal data. Its 100 rows reproduce the briefing's reference distributions. The same basename at `../../incidents-analysis/incidents-nexova.csv` is the original private dataset, excluded from Git; never use or upload it for public evidence. Start the API and Vite as above, load the synthetic fixture in the UI, and capture the actual rendered results. Capture the CLI separately with `python scripts/analyze.py scripts/incidents-nexova.csv` and answer `n` at the export prompt. Review images before sharing. HTTP/API smoke tests do not count as browser screenshots.

The clean npm install uses `--legacy-peer-deps` because the checked-in dependency graph includes a peer-dependency conflict that makes a plain `npm ci` fail with the current npm resolver. `--ignore-scripts` avoids dependency lifecycle scripts; the test, typecheck, and build commands are run explicitly afterward.
