# Analizador de incidentes Nexova — Fase 1

La Fase 1 entrega un analizador CSV de línea de comandos y un núcleo reusable en Python. La Etapa 3 añade un adaptador FastAPI que reutiliza el mismo parser, validación, agregación y exportador. La Etapa 4 añade un backoffice React/TypeScript que consume esos agregados; consulta [`uis/backoffice/README.md`](../uis/backoffice/README.md).

Consulta [`../services/api/README.es.md`](../services/api/README.es.md) para instalación, endpoints, respuesta, CORS local y limitaciones del estado en memoria.

## Ejecución

Desde la raíz del repositorio:

```bash
python scripts/analyze.py incidents-analysis/incidents-nexova.csv
```

Para evaluación reproducible sin compartir el archivo privado, ejecuta el dataset público **completamente sintético** (no es una copia ni una transformación del original):

```bash
python scripts/analyze.py scripts/incidents-nexova.csv
```

El nombre solicitado por la rúbrica se comparte deliberadamente: `scripts/incidents-nexova.csv` es el dataset sintético público, mientras que `incidents-analysis/incidents-nexova.csv` es el dataset original privado, excluido de Git. Ambos reproducen las distribuciones agregadas del briefing. El sintético solo contiene compañías y descripciones ficticias y direcciones reservadas `.invalid`; no tiene correos ni datos personales de clientes reales.

La CLI muestra agregados y pregunta si desea escribir `results.csv`. Responda `s` para exportar o `n` para omitir. Una respuesta redirigida por stdin también sirve; EOF o una respuesta inesperada omiten la exportación. El archivo generado contiene únicamente métricas agregadas y está excluido de Git.

## Contrato CSV

Se requiere UTF-8 (se admite BOM UTF-8), separador coma y estas cabeceras exactas, en este orden:

```text
ticket_id,date,client_company,category,description,agent_id,status,customer_email,satisfaction_score
```

Una fila con un número incorrecto de columnas o comillas CSV mal formadas rechaza el archivo. La validación por registro elimina espacios al inicio/final y comprueba:

- Formatos de ID: `NXV-######` y `AGT-##`.
- Fecha calendario ISO `YYYY-MM-DD`.
- Empresa no vacía, descripción de al menos cinco caracteres y correo no vacío que contenga `@`.
- Categoría `TECHNICAL`, `BILLING`, `ACCESS`, `HR_QUERY` o `COMPLAINT`.
- Estado `OPEN`, `CLOSED` o `DISCARDED`.
- Puntaje entero de 1 a 5 cuando está presente; obligatorio para `CLOSED`, opcional para los otros estados.
- Todas las apariciones de un ID de ticket no vacío repetido se consideran inválidas.

Las siete reglas del briefing se cuentan por separado. También se informan errores de formato de ID, fecha, estado y puntaje. Un registro con varias infracciones incrementa cada contador aplicable, pero cuenta una sola vez como inválido. Los registros inválidos se excluyen de categorías, estados y satisfacción. Los porcentajes usan como denominador los registros válidos; el promedio de satisfacción usa solo tickets `CLOSED` válidos con puntaje.

## Privacidad y Git

Los resultados en memoria contienen solo agregados. La consola, los errores de validación y el CSV exportado no incluyen valores de fila, correos, empresas ni descripciones. El dataset original y `results.csv` se ignoran localmente: no se deben forzar al índice ni publicar. Para desarrollo y tests se usan registros sintéticos.

## Pruebas

Desde la raíz (tras instalar `requirements-api.txt` en un entorno aislado):

```bash
.venv/bin/python -m unittest tests.test_incidents_analysis services.api.tests.test_api -v
```

La suite cubre validación, entradas mal formadas, exportación, privacidad y un test de aceptación contra el fixture local oficial de 100 registros. Si el fixture privado no está presente, ese test se omite; no se necesita para ejecutar las pruebas unitarias y no debe incluirse en el commit.

Resumen verificado localmente contra el fixture oficial (calculado por el analizador, no codificado en la lógica):

- 100 registros; 96 válidos y 4 inválidos.
- Categorías: 28 TECHNICAL, 18 BILLING, 21 ACCESS, 17 HR_QUERY, 12 COMPLAINT.
- Estados: 27 OPEN, 56 CLOSED y 13 DISCARDED.
- Cuatro reglas inválidas con una ocurrencia cada una: empresa faltante, categoría inválida, correo inválido y ticket cerrado sin puntaje; los demás contadores implementados dan cero.
- Los 56 tickets CLOSED válidos tienen puntaje; distribución 1:2, 2:5, 3:10, 4:22 y 5:17; promedio 3.84/5.
- Porcentajes de categoría/estado calculados sobre los 96 registros válidos y mostrados con un decimal.

El CSV oficial local `incidents-analysis/incidents-nexova.csv` contiene información personal: permanece ignorado por Git y solo debe procesarse localmente. No lo adjuntes al PR ni lo envíes a servicios externos. La ejecución local no equivale a una captura de pantalla; si se requiere evidencia visual, captura la salida real de la CLI con el dataset sintético.
