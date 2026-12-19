# API del analizador de incidencias de Nexova

Adaptador FastAPI del paquete compartido `incidents_analysis`. El alcance se limita a analizar CSV de incidencias y exportar agregados; no es el backend empresarial futuro. La interfaz complementaria se documenta en [`uis/backoffice/README.md`](../../uis/backoffice/README.md).

## Instalación y ejecución

Desde la raíz del repositorio, crea/usa un entorno Python aislado e instala las dependencias fijadas:

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-api.txt
uvicorn services.api.app.main:app --reload
```

Documentación interactiva: <http://127.0.0.1:8000/docs>. OpenAPI JSON: <http://127.0.0.1:8000/openapi.json>.

La API acepta un archivo `.csv` delimitado por comas y codificado en UTF-8/UTF-8-BOM, con las nueve columnas exactas requeridas. El límite de subida es 5 MiB. La aplicación no guarda archivos en una ruta durable; el parser multipart de Starlette puede usar un spool temporal limitado a la petición, que se cierra al terminar el procesamiento.

## Endpoints

### `POST /api/incidents/analyze`

Campo multipart: `file`.

```bash
curl -F 'file=@incidents-analysis/incidents-nexova.csv;type=text/csv' \
  http://127.0.0.1:8000/api/incidents/analyze
```

Devuelve JSON solo con agregados. Ejemplo de estructura (valores ilustrativos):

```json
{
  "total_records": 100,
  "valid_records": 96,
  "invalid_records": 4,
  "invalid_breakdown": {
    "client_company_missing": 1,
    "category_invalid": 1,
    "customer_email_invalid": 1,
    "closed_score_missing": 1
  },
  "category_breakdown": {
    "TECHNICAL": { "count": 28, "percentage": 29.1666666667 },
    "BILLING": { "count": 18, "percentage": 18.75 },
    "ACCESS": { "count": 21, "percentage": 21.875 },
    "HR_QUERY": { "count": 17, "percentage": 17.7083333333 },
    "COMPLAINT": { "count": 12, "percentage": 12.5 }
  },
  "status_breakdown": {
    "OPEN": { "count": 27, "percentage": 28.125 },
    "CLOSED": { "count": 56, "percentage": 58.3333333333 },
    "DISCARDED": { "count": 13, "percentage": 13.5416666667 }
  },
  "satisfaction": {
    "scored_closed_tickets": 56,
    "average": 3.84,
    "score_distribution": { "1": 3, "2": 6, "3": 12, "4": 18, "5": 17 }
  }
}
```

Las causas de `invalid_breakdown` pueden solaparse cuando una fila incumple varias reglas; `invalid_records` cuenta cada fila inválida una sola vez. Un CSV estructuralmente válido con registros inválidos según reglas de negocio produce análisis exitoso (HTTP 200).

### `GET /api/incidents/results/export`

Descarga `results.csv` con encabezado `Content-Disposition: attachment`, generado por la misma función `export_summary_csv` que usa el CLI. Devuelve 404 hasta que se complete un análisis exitoso.

## Validación y privacidad

- `400`: falta el campo multipart `file`.
- `413`: subida mayor de 5 MiB.
- `415`: extensión o tipo multimedia no admitidos.
- `422`: archivo vacío, UTF-8 inválido, encabezado incompatible, comillas CSV malformadas o número de columnas incorrecto.
- `500`: mensaje genérico seguro ante errores de procesamiento inesperados, sin detalles internos.
- Solo se conserva como estado de aplicación el `AnalysisResult` agregado. La aplicación no guarda, registra ni devuelve bytes, filas, emails, descripciones o empresas. Starlette puede usar un spool temporal mientras analiza una petición multipart; el recurso de esa petición se cierra al procesarla. Los errores no reflejan valores de filas.
- `latest_analysis` protege lecturas/escrituras concurrentes dentro del proceso; solo se actualiza tras un análisis exitoso y una subida fallida mantiene el resultado anterior.
- El estado es local al proceso, a una instancia, y no se comparte entre workers o réplicas. Reiniciar el proceso borra el resultado. Es una limitación de demostración, no almacenamiento durable ni diseño multiusuario de producción.
- CORS permite solo orígenes locales explícitos (`localhost`/`127.0.0.1` en puertos 3000 y 5173), sin comodín. Los orígenes productivos deben aprobarse/configurarse deliberadamente antes del despliegue. CORS no reemplaza autenticación ni autorización.
- Vite reenvía `/api` a la API local de forma predeterminada, así que el flujo de desarrollo del backoffice comparte origen y no requiere ampliar CORS. El uso directo desde navegador contra una API remota requiere aprobar explícitamente el origen exacto del frontend; no uses un comodín.

## Núcleo compartido y verificación local

La API decodifica bytes acotados en memoria y llama al parser público de flujos CSV y a `analyze_records` de `incidents_analysis`; no duplica el esquema ni las reglas de negocio. La exportación de API y CLI usa `export_summary_csv`.

```bash
.venv/bin/python -m unittest tests.test_incidents_analysis services.api.tests.test_api -v
.venv/bin/python -m compileall -q incidents_analysis scripts services/api
```

La fixture oficial `incidents-analysis/incidents-nexova.csv` es un archivo local sensible e ignorado por Git. Nunca debe confirmarse en Git ni enviarse a servicios externos. Los agregados verificados son 100 totales, 96 válidos, 4 inválidos, categorías 28/18/21/17/12, estados 27/56/13 y satisfacción promedio 3.84 sobre 56 tickets cerrados con puntuación. Si está disponible, la prueba de aceptación compara la API con `analyze_csv` sobre esa fixture local.
