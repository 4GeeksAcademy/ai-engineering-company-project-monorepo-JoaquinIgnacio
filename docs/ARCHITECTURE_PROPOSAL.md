# Propuesta de arquitectura de backend para Nexova Solutions

> **Estado:** propuesta técnica documental, pendiente de validación empresarial. No describe un backend implementado ni aprueba por sí misma decisiones de producto, datos o infraestructura. Los árboles y rutas de este documento son conceptuales; no se crean servicios ni endpoints reales en esta etapa.

## 1. Introducción y propósito

Nexova opera en varias líneas de negocio y utiliza herramientas que, según su contexto empresarial, no están conectadas adecuadamente. Antes de construir un backend conviene acordar límites funcionales, responsabilidades, contratos de integración y tratamiento de datos. Sin esa definición, una API central podría trasladar al código la fragmentación existente o acoplar dominios que necesitan evolucionar de manera distinta.

Este documento propone una arquitectura de referencia con FastAPI para una futura API empresarial. Su propósito es orientar una implementación posterior, facilitar la conversación entre negocio y tecnología y hacer explícitos riesgos y decisiones pendientes. **No es una implementación:** no crea una aplicación FastAPI, no configura infraestructura y no define contratos aprobados.

## 2. Contexto empresarial y necesidades

El contexto de Nexova describe una consultora de talento con operaciones en Valencia y una oficina de expansión en Miami, 120 empleados y un equipo de Tecnología e Infraestructura de seis personas. Sus líneas de negocio principales son headhunting, outsourcing de soporte al cliente y formación corporativa.

Las necesidades más relevantes para una futura API son:

- **Selección y candidaturas:** el cribado de CVs se realiza manualmente; el contexto indica que un consultor puede revisar entre 30 y 80 CV por proceso. Los clientes solicitan actualizaciones porque no hay visibilidad en tiempo real del estado de cada candidatura. Las ideas de scoring, búsqueda y comunicación asistida por IA son objetivos futuros, no capacidades actualmente desplegadas.
- **Formación corporativa:** el catálogo reside en un PDF, las inscripciones se tramitan por Google Forms y hojas de cálculo, y el seguimiento se apoya en listas de asistencia. Se necesita evaluar una gestión más estructurada del catálogo, las inscripciones y el progreso.
- **Soporte externalizado:** los agentes atienden por teléfono, email y chat. El contexto señala que falta una base de conocimiento centralizada y visibilidad operativa; describe 48 horas de tiempo medio de resolución frente a un SLA comprometido de 24 horas.
- **Fragmentación:** se mencionan un ATS interno, HubSpot, Zendesk legacy, Google Workspace y hojas de cálculo. No se documentan sus versiones, APIs, esquemas ni permisos de integración; que se mencionen no prueba que puedan conectarse sin trabajo adicional.
- **Crecimiento y mantenimiento:** la variedad de equipos y procesos hace importante separar responsabilidades y mantener una solución que el equipo técnico descrito pueda operar sin incorporar desde el inicio la carga de numerosos servicios distribuidos.

Las cifras y condiciones anteriores son las declaradas por el briefing; no son mediciones auditadas independientemente. El detalle empresarial y las limitaciones conocidas se recogen en [`CONTEXT.md`](../CONTEXT.md) y en [`memory-bank/projectbrief.md`](../memory-bank/projectbrief.md).

## 3. Selección del patrón arquitectónico

| Alternativa                             | Ventajas                                                                                                                                                                                                 | Costes y ajuste a Nexova                                                                                                                                                                                    |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **MVC**                                 | Modelo conocido que separa modelo, vista y controlador; puede ser suficiente para una aplicación pequeña o una API acotada.                                                                              | No define por sí solo límites entre los dominios de Nexova ni cómo aislar integraciones externas. Los controladores pueden acumular reglas si no se fijan responsabilidades adicionales.                    |
| **Arquitectura en capas**               | Distingue transporte, aplicación/negocio y acceso a datos o servicios externos; permite probar reglas sin depender necesariamente de HTTP o de una integración real.                                     | Añade estructura y puede volverse ceremoniosa si se crean capas y abstracciones sin necesidad para cada operación.                                                                                          |
| **Monolito modular con capas internas** | Un único servicio desplegable con módulos de dominio y responsabilidades internas claras. Mantiene simples el desarrollo y la operación iniciales a la vez que permite limitar dependencias entre áreas. | Exige disciplina para proteger límites de módulos; un modelo compartido indiscriminadamente puede recrear acoplamiento dentro del monolito.                                                                 |
| **Microservicios/serverless**           | Posibilitan aislamiento y escalado o despliegue independiente cuando hay requisitos que lo justifican.                                                                                                   | Elevan la complejidad de integración, observabilidad, seguridad, redes, despliegue y coordinación. El contexto no documenta hoy equipos autónomos o requisitos operativos que hagan necesario comenzar así. |

### Recomendación preliminar

Se recomienda **un monolito modular con separación en capas y módulos organizados por dominio**, desplegado inicialmente como una API central dentro de `services/`. La recomendación concuerda con el README raíz del monorepo, que propone una API FastAPI centralizada y aconseja evitar microservicios tempranos.

La decisión se justifica como propuesta porque Nexova tiene varios procesos que necesitan interoperar, herramientas descritas como desconectadas y un equipo tecnológico de seis personas. Una aplicación única reduce inicialmente la carga de despliegue y operación; separar módulos de selección, formación y soporte evita que esa unidad de despliegue signifique mezclar sus reglas y datos. Las capas internas dan un lugar explícito a validación HTTP, casos de uso y adaptadores.

La propuesta no presupone reemplazar HubSpot, Zendesk ni el ATS. Las integraciones deberán verificarse caso por caso. Se podría reconsiderar el patrón si aparecen requisitos medibles de escalado independiente, disponibilidad/aislamiento distintos por dominio, despliegues autónomos o equipos con ownership y operación independientes. Extraer un worker también tendría sentido si una tarea de larga duración necesitara ejecutarse fuera del ciclo de petición-respuesta; el monorepo contempla esta posibilidad, pero no se propone crear uno ahora.

## 4. Estructura de carpetas y módulos

El siguiente árbol es **un ejemplo conceptual** para una futura implementación. No representa archivos o carpetas existentes ni se crea como parte de este documento.

```text
services/
└── api/                              # Servicio FastAPI futuro
    ├── README.md                    # Alcance, ejecución y decisiones del servicio
    ├── app/
    │   ├── main.py                  # Crea la aplicación y registra routers/middleware
    │   ├── core/
    │   │   ├── config.py             # Configuración tipada por entorno
    │   │   └── dependencies.py       # Dependencias compartidas de aplicación
    │   ├── recruitment/              # Dominio de selección
    │   │   ├── router.py             # Operaciones HTTP del dominio
    │   │   ├── schemas.py            # Entradas/salidas y validación API
    │   │   ├── service.py            # Casos de uso y reglas de selección
    │   │   ├── repository.py         # Puerto/contrato de acceso a datos
    │   │   └── models.py             # Modelos de persistencia, si se elige ORM
    │   ├── training/                 # Dominio de formación
    │   │   ├── router.py
    │   │   ├── schemas.py
    │   │   ├── service.py
    │   │   ├── repository.py
    │   │   └── models.py
    │   ├── integrations/             # Adaptadores externos y clientes autorizados
    │   │   ├── hubspot.py            # Solo tras verificar contrato y permisos
    │   │   ├── zendesk.py            # Solo tras verificar contrato y permisos
    │   │   └── google_workspace.py   # Solo tras verificar contrato y permisos
    │   └── ...                       # Otros dominios si se priorizan
    └── tests/
        ├── recruitment/              # Pruebas de casos de uso y contrato API
        └── training/
```

### Responsabilidades propuestas

- **`main.py`:** punto de composición: construir la aplicación, incluir routers y registrar middleware/configuración transversal. No debería contener las reglas de los procesos ni todas las rutas.
- **`core/`:** configuración común y mecanismos transversales cuidadosamente delimitados. No debe convertirse en un cajón para reglas específicas de un dominio.
- **Módulos de dominio:** agrupan las capacidades relacionadas. Se priorizan inicialmente selección y formación como ejemplos; soporte, ventas, RRHH, marketing y reportes ejecutivos pueden incorporarse cuando se confirme su prioridad y alcance.
- **Routers:** adaptan HTTP al caso de uso: reciben parámetros/cuerpos, dependen de servicios y traducen el resultado a códigos y respuestas HTTP. Mantienen delgada la capa de transporte.
- **Schemas:** modelos de entrada y salida del contrato API, con validaciones de forma y tipos. No son automáticamente el modelo de persistencia.
- **Servicios/casos de uso:** expresan acciones de negocio y coordinan sus reglas. No deberían depender de detalles propios del protocolo HTTP.
- **Repositorios:** separan casos de uso de la tecnología concreta de persistencia. La base de datos y el ORM aún no están seleccionados; el ejemplo no los da por existentes.
- **Integraciones externas:** adaptadores que encapsulan protocolos y contratos de sistemas de terceros, con credenciales gestionadas fuera del código. No se debe asumir que esos sistemas ofrecen una API disponible.
- **Pruebas:** verificar reglas y contratos en el alcance aprobado. Las pruebas de integración requerirían dependencias de prueba y contratos confirmados; no se supone que estén implementadas.

Los schemas HTTP y los modelos de persistencia pueden diferir. Por ejemplo, una respuesta pública podría omitir campos internos o secretos, aunque la entidad persistida tenga otros atributos. Mantenerlos separados reduce la exposición accidental de datos y evita acoplar el contrato de clientes a la estructura de una base de datos.

**Recorrido conceptual de una solicitud:** `HTTP → Router → Servicio/caso de uso → Repositorio o adaptador de integración → Servicio → respuesta del Router en JSON`. Si una acción no requiere persistencia ni integración, el caso de uso puede operar sobre reglas y datos recibidos; no se debe añadir un repositorio ficticio solo para seguir el dibujo.

## 5. Organización de endpoints con FastAPI

La documentación oficial muestra `APIRouter` para agrupar operaciones relacionadas en módulos distintos e `include_router()` para incorporarlos a la aplicación. Un router puede organizar operaciones y, al incluirse, recibir configuración como prefijo, etiquetas, dependencias y respuestas comunes.

Como **ejemplos conceptuales**, la futura API podría agrupar rutas así:

| Router de dominio                   | Ejemplos de rutas propuestas                                      |
| ----------------------------------- | ----------------------------------------------------------------- |
| Selección (`recruitment`)           | `/api/v1/recruitment/candidates`, `/api/v1/recruitment/positions` |
| Formación (`training`)              | `/api/v1/training/courses`, `/api/v1/training/enrollments`        |
| Soporte (`support`), si se prioriza | `/api/v1/support/tickets`                                         |

Los nombres no constituyen endpoints implementados ni contratos aprobados. Métodos HTTP, campos, paginación, errores, autenticación y autorización deberán definirse con los responsables de negocio antes de desarrollar.

No conviene concentrar todas las rutas en `main.py`: aumenta el tamaño del punto de entrada, mezcla dominios y hace más difícil encontrar y probar responsabilidades. El punto de composición puede incluir routers de dominio; el router puede declarar dependencias del framework o de la aplicación, mientras que el servicio aplica el caso de uso. Las políticas de acceso deben verificarse antes de ejecutar la operación, pero los roles y permisos concretos de Nexova están pendientes de definición.

## 6. Convenciones oficiales de FastAPI

Las siguientes prácticas se apoyan en las guías oficiales consultadas:

1. **Múltiples archivos y routers:** [Bigger Applications — Multiple Files](https://fastapi.tiangolo.com/tutorial/bigger-applications/) muestra cómo organizar operaciones en módulos y usar `APIRouter` e `include_router()`, con prefijos, etiquetas, dependencias y respuestas. Esto respalda la composición desde `main.py` en vez de reunir todas las operaciones en un único archivo.
2. **CORS:** [CORS (Cross-Origin Resource Sharing)](https://fastapi.tiangolo.com/tutorial/cors/) define un origen como la combinación de protocolo, dominio/host y puerto, documenta `CORSMiddleware` y permite configurar orígenes, métodos, encabezados y credenciales. La guía advierte las limitaciones de los comodines cuando intervienen credenciales y favorece especificar orígenes permitidos.
3. **Configuración y variables de entorno:** [Settings and Environment Variables](https://fastapi.tiangolo.com/advanced/settings/) explica por qué la configuración externa —incluidos secretos— suele leerse de variables de entorno; muestra settings tipados con `pydantic-settings`/`BaseSettings`, validación, lectura opcional de `.env` y reutilización de la instancia mediante `@lru_cache`.

FastAPI permite aplicaciones distribuidas en varios archivos, pero **no obliga** a organizar el software por dominios, emplear capas, usar repositorios ni adoptar una arquitectura específica. La división por dominio y capas descrita aquí es una decisión de diseño para Nexova. Asimismo, los nombres de carpetas y dominios del árbol son propuestas, no convenciones impuestas por el framework.

## 7. Relación entre frontend y backend

El monorepo orienta la separación por responsabilidades:

- **`uis/`:** aplicaciones con interfaz para personas, como el sitio público y la herramienta interna de selección.
- **`services/`:** APIs y procesos backend; el README del repositorio recomienda una API central FastAPI al inicio.
- **`shared/` y `packages/`:** recursos y bibliotecas reutilizables cuando haya consumidores concretos. No es necesario compartir modelos de persistencia con los frontends; si se comparte un contrato, debe diseñarse explícitamente para evitar revelar estructuras internas.

Un monorepositorio organiza el código fuente, pero no obliga a ejecutar o desplegar frontend y backend como un único proceso. Podrían construirse y desplegarse por separado según se decida para cada entorno.

La comunicación prevista sería mediante solicitudes HTTP: el frontend envía una petición a una URL configurable, el backend valida la entrada, ejecuta el caso de uso y responde con un estado HTTP y una representación JSON. Los errores también deberán tener un formato y códigos acordados.

**Talent Pipeline Tracker** es un ejemplo de consumidor frontend ya presente en el repositorio. Su README documenta que actualmente utiliza un playground académico compartido como API de prueba; no consume un backend Nexova implementado en este monorepo. El **sitio público** existente es HTML/JavaScript estático y su formulario se describe como una demostración en navegador que no transmite ni almacena datos. Por tanto, ese formulario no es un servicio empresarial de recepción de candidaturas.

## 8. Variables de entorno, configuración y CORS

Las URLs cambian entre desarrollo, pruebas y producción; las credenciales pueden ser sensibles. Conviene inyectarlas por entorno y validarlas al iniciar la aplicación en vez de codificarlas directamente. No se deben incluir secretos en el repositorio, en variables públicas del frontend ni en ejemplos documentales.

Nombres **conceptuales**, sin valores ni secretos:

| Variable propuesta                                                           | Consumidor/uso                                                       | Consideración                                                                                                                                                                        |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_API_URL`                                                        | Frontend Next.js que deba conocer la URL pública de la API           | En Next.js, el prefijo `NEXT_PUBLIC_` implica exposición al cliente; nunca incluir credenciales aquí. El frontend existente ya documenta esta variable para su playground académico. |
| `DATABASE_URL`                                                               | Backend, si se selecciona una base de datos                          | Contiene información de conexión sensible; debe suministrarse mediante un mecanismo de secretos apropiado para el entorno. La base aún no está elegida.                              |
| `CORS_ALLOWED_ORIGINS`                                                       | Backend, lista de orígenes frontend autorizados para el entorno      | La representación y el parseo deberán acordarse; cada origen incluye esquema, host y puerto cuando corresponda.                                                                      |
| `HUBSPOT_CLIENT_SECRET`, `ZENDESK_API_TOKEN`, `GOOGLE_WORKSPACE_CREDENTIALS` | Backend/adaptador de integración, solo si la integración es aprobada | Nombres ilustrativos, no credenciales existentes. No se deben crear ni configurar hasta verificar contratos, alcance y autorización.                                                 |

CORS debe configurarse según los orígenes realmente usados por cada entorno, permitiendo explícitamente solo los necesarios y los métodos/encabezados requeridos. `https://app.example` y `http://localhost:3000`, por ejemplo, son orígenes diferentes; un puerto distinto también cambia el origen. Si se necesitan cookies o credenciales en navegador, la configuración requiere especial cuidado y no debe combinarse sin análisis con una autorización comodín. CORS es una política aplicada por navegadores para solicitudes entre orígenes: **no sustituye autenticación, autorización, validación de entradas ni protección de datos**.

## 9. Riesgos arquitectónicos y mitigaciones

| Riesgo y causa                                                                                                                                             | Consecuencia posible                                                                                                         | Mitigación propuesta                                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dependencias excesivas entre dominios:** módulos que leen o modifican directamente datos y reglas internas de otros dominios.                            | Cambios en selección podrían romper formación u otros consumidores; aumenta el acoplamiento y dificulta pruebas y evolución. | Definir límites y ownership por dominio; acceder a capacidades de otro módulo mediante interfaces/casos de uso explícitos; evitar una entidad o repositorio global que concentre reglas inconexas. Revisar dependencias en cambios de diseño.                                                                       |
| **Exposición de CVs y datos personales:** falta de decisiones previas sobre acceso, respuesta API, almacenamiento o retención.                             | Acceso no autorizado, exposición de campos sensibles o conservación de datos más allá de lo permitido.                       | Antes de implementar, definir clasificación, finalidad, acceso mínimo, autorización por rol/relación, campos de respuesta, auditoría, retención y eliminación. Mantener control humano en decisiones de selección asistidas por IA hasta acordar salvaguardas. No usar datos personales reales en ejemplos o tests. |
| **Integraciones heredadas sin contratos verificados:** se conocen nombres de sistemas, pero no sus APIs, versiones, permisos o calidad de datos.           | Integraciones inviables o frágiles, duplicación, pérdida/inconsistencia de datos y dependencia de supuestos.                 | Inventariar y validar cada interfaz con sus responsables; documentar contratos, errores, límites y estrategia de sincronización; encapsular cada integración en un adaptador; empezar solo por integraciones aprobadas y con pruebas de contrato.                                                                   |
| **CORS y configuración inconsistente entre entornos:** URLs, puertos u orígenes cambian; comodines o credenciales se configuran sin distinguir el entorno. | El navegador bloquea solicitudes legítimas o se permite un origen más amplio de lo previsto.                                 | Mantener listas explícitas por entorno, probar preflight y solicitudes desde las URLs reales, revisar métodos/encabezados necesarios y tratar CORS por separado de autenticación/autorización. No usar secretos en configuración pública del frontend.                                                              |
| **Semántica y calidad de indicadores no acordadas:** distintas áreas pueden interpretar de forma diferente estados, SLA o métricas.                        | Dashboards centralizados podrían presentar cifras inconsistentes y generar decisiones equivocadas.                           | Asignar responsables de cada indicador, definir fórmula, fuente, periodo y frescura antes de agregarlo; etiquetar datos no verificados y monitorizar fallos de ingesta.                                                                                                                                             |

## 10. Decisiones pendientes y evolución

### Hechos del contexto

- Nexova tiene operaciones de selección, formación, soporte, ventas, marketing, RRHH, tecnología y dirección.
- El contexto menciona HubSpot, Zendesk legacy, un ATS propio, Google Workspace y hojas de cálculo, y describe herramientas desconectadas.
- El equipo de Tecnología e Infraestructura se describe con seis personas.
- Ya existen frontends académicos en el monorepo; Talent Pipeline Tracker usa un playground de pruebas y el sitio público no envía los datos de su formulario.

### Supuestos de esta propuesta

- Una API central puede servir como punto de entrada futuro para capacidades compartidas, siempre que se confirme el alcance y no se intente reemplazar automáticamente cada herramienta.
- Selección y formación son dominios útiles para ilustrar módulos; su priorización aquí no equivale a una decisión de roadmap.
- La separación por dominio y capas aporta claridad, pero debe mantenerse proporcional al tamaño del equipo y al alcance que se apruebe.

### Decisiones necesarias antes de implementar

1. **Prioridad y alcance:** qué dominio o flujo se atenderá primero, quién lo aprueba y qué resultados funcionales se esperan.
2. **Modelo y almacenamiento:** entidades, fuentes de verdad, relaciones, calidad de datos y tecnología de persistencia; actualmente no están definidos para esta API.
3. **Identidad y acceso:** mecanismo de autenticación, roles, permisos por cliente/equipo y límites de acceso a candidaturas y CVs.
4. **Protección de datos:** finalidades, base de tratamiento, retención, eliminación, trazabilidad y requisitos aplicables a candidatos, alumnos, empleados y clientes.
5. **Integraciones:** APIs y contratos disponibles, credenciales, límites, errores, sincronización y responsables de HubSpot, Zendesk, ATS y Google Workspace.
6. **Contratos API:** versión, esquemas, estados, errores, paginación, compatibilidad con clientes frontend y política de cambios.
7. **Operación:** despliegue, disponibilidad, telemetría, logging, alertas, copias de seguridad y responsables de operación.
8. **IA en procesos:** fuentes autorizadas, evaluación, explicación, umbrales y nivel de aprobación humana para scoring, búsqueda o automatización. El briefing expresa necesidades futuras, no políticas aprobadas.

La arquitectura deberá evolucionar por evidencia: primero acordar un dominio y su contrato, implementar límites claros en el monolito y observar el comportamiento operativo; separar un componente solo si aparecen requisitos que justifiquen asumir el coste adicional.

## 11. Referencias

### Fuentes oficiales de FastAPI

- [FastAPI — Bigger Applications: Multiple Files](https://fastapi.tiangolo.com/tutorial/bigger-applications/)
- [FastAPI — CORS (Cross-Origin Resource Sharing)](https://fastapi.tiangolo.com/tutorial/cors/)
- [FastAPI — Settings and Environment Variables](https://fastapi.tiangolo.com/advanced/settings/)

### Documentación interna del monorepositorio

- [Contexto empresarial de Nexova](../CONTEXT.md)
- [README raíz: organización del monorepo y recomendación de backend](../README.md)
- [Guía de servicios backend](../services/README.md)
- [Guía de documentación transversal](README.md)
- [Guía de interfaces](../uis/README.md)
- [Guía de paquetes compartidos](../packages/README.md)
- [Guía de recursos compartidos](../shared/README.md)
- [Memoria de proyecto](../memory-bank/projectbrief.md)
- [Contexto técnico del repositorio](../memory-bank/techContext.md)
- [README de Talent Pipeline Tracker](../uis/talent-pipeline-tracker/README.md)
- [README del sitio público de Nexova](../uis/website/README.md)
