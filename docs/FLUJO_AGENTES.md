# Flujo de responsabilidades — My English Adventure

## Alcance y activación

La coordinación permanece en la conversación principal. Los tres perfiles locales son configuraciones, no procesos permanentes. Crear los perfiles no los activa ni autoriza delegaciones futuras.

Cada delegación requiere autorización explícita de la usuaria con objetivo, perfil, archivos permitidos y verificaciones. La coordinación transmite esa autorización; no puede concederla por sí misma. Los subagentes no pueden ampliar el alcance ni delegar sin nueva autorización.

AGENTS.md conserva sus reglas. Ningún perfil concede permisos adicionales ni crea un sandbox independiente: se mantienen las restricciones de la sesión. No acceder a otros proyectos, secretos, configuraciones globales ni a `src/features/daily-verbs/database`, tampoco mediante búsquedas o preparación en Git.

## Responsabilidades y entregables

| Responsabilidad | Actividad | Entregable |
| --- | --- | --- |
| Coordinación | Delimitar, pedir aprobación, asignar archivos y consolidar evidencia. | Plan acotado, autorizaciones y resultado final con pendientes. |
| Desarrollo | Implementar exclusivamente cambios autorizados. | Archivos afectados, explicación, verificaciones y riesgos. |
| QA | Revisar y ejecutar pruebas autorizadas sin corregir archivos. | Hallazgos con evidencia, comandos, resultados y pruebas pendientes. |
| Documentación | Sintetizar hechos comprobados y decisiones aprobadas. | Informe o cambios solo en documentos expresamente autorizados. |

Un solo agente modifica código a la vez, incluida la coordinación. Se recomienda trabajo secuencial; no ejecutar QA sobre archivos que desarrollo todavía esté editando. La documentación también debe esperar resultados estables.

## Secuencia de una tarea

1. Coordinación revisa Git e instrucciones y presenta objetivo, archivos, límites y comprobaciones.
2. La usuaria autoriza los cambios y, de forma explícita, la delegación que corresponda.
3. Desarrollo recibe el alcance exacto. Si necesita ampliarlo, se detiene y lo comunica.
4. Al terminar desarrollo, QA revisa el resultado estable y ejecuta únicamente las comprobaciones autorizadas.
5. Si QA encuentra errores, informa sin corregir. Coordinación determina si la corrección está cubierta o requiere nueva aprobación.
6. Documentación prepara el resumen; solo escribe en archivos autorizados. El documento maestro requiere aprobación específica y no se modifica como parte de esta configuración.
7. Coordinación entrega el resultado y espera revisión. No hay staging, commit, push ni cambio de rama implícitos.

## Verificaciones y automatización

Con autorización para la tarea, se pueden ejecutar herramientas locales disponibles: TypeScript sin emisión ni caché incremental, pruebas unitarias sin caché y comprobaciones de diff. Antes de cada ejecución se verifican configuración y efectos. Si una prueba escribe archivos, requiere instalaciones o puede alterar datos, no se ejecuta bajo un alcance de solo lectura.

Instalaciones, servidores, escritura en Git, modificaciones adicionales y operaciones sobre bases de datos requieren autorización específica. La ubicación protegida queda excluida de toda exploración. La revisión visual depende de la disponibilidad real de navegador y no sustituye la aprobación del diseño por la usuaria.

Cada informe debe distinguir: inspección de código, pruebas existentes, comandos realmente ejecutados con resultado y código de salida, pruebas visuales reales, antecedentes manuales informados y pendientes. No presentar planes como funcionalidades implementadas.

## Formato de encargo

- Autorización de la usuaria y perfil solicitado.
- Objetivo y resultado esperado.
- Archivos permitidos y exclusiones.
- Acciones permitidas: lectura, escritura y verificaciones concretas.
- Confirmación de que no hay otro agente modificando código.
- Entregable y condición de parada.

## Prueba controlada posterior de carga

La sintaxis TOML y los campos pueden validarse sin activar agentes. Esto no demuestra que la extensión haya cargado los perfiles.

Después de autorización específica, abrir una sesión de Codex en este repositorio para permitir el descubrimiento de perfiles. Solicitar un solo perfil por su nombre exacto: `desarrollo`, `qa` o `documentacion`.

Para cada perfil, asignar únicamente: resumir su rol, restricciones y entregable a partir de sus instrucciones, sin ejecutar comandos, editar archivos ni delegar. Comprobar en la interfaz o evidencia de la sesión que se cargó el perfil solicitado, no solo un agente genérico. Si no puede comprobarse, marcar la carga como pendiente; no instalar herramientas ni cambiar configuración global.

Repetir secuencialmente con cada perfil y comparar el estado de Git antes y después. La coordinación consolida los resultados. Esta prueba todavía no se ha ejecutado y no está autorizada por la mera creación de los archivos.

Referencia del formato: [documentación oficial de agentes personalizados de Codex](https://learn.chatgpt.com/docs/agent-configuration/subagents).
